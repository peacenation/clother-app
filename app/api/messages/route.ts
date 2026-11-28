import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { messages, projects, user } from "@/drizzle/schema";
import { errorResponse, getSessionUser, HttpError, requireUser } from "@/lib/auth";
import { loadAccessibleProject } from "@/lib/projects";
import {
  createNotification,
  getUserPrefsAndContact,
  isEmailEnabled,
  sendNotificationEmail,
} from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const me = requireUser(await getSessionUser(req));
    const projectId = new URL(req.url).searchParams.get("projectId");
    const project = await loadAccessibleProject(me, projectId);

    const rows = await db
      .select({
        id: messages.id,
        body: messages.body,
        attachmentUrl: messages.attachmentUrl,
        createdAt: messages.createdAt,
        senderId: messages.senderId,
        senderName: user.name,
        senderEmail: user.email,
        senderGroup: user.group,
        senderAdminType: user.adminType,
      })
      .from(messages)
      .innerJoin(user, eq(user.id, messages.senderId))
      .where(eq(messages.projectId, project.id))
      .orderBy(asc(messages.createdAt));

    return NextResponse.json({ messages: rows });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const me = requireUser(await getSessionUser(req));
    const body = await req.json().catch(() => null);
    const project = await loadAccessibleProject(me, body?.projectId);

    const text = typeof body?.body === "string" ? body.body.trim() : "";
    if (!text) throw new HttpError(400, "Message body is required");
    if (text.length > 1000) throw new HttpError(400, "Message is too long (max 1000 characters)");

    // Sender always comes from the session — never from the request body.
    const [msg] = await db
      .insert(messages)
      .values({ projectId: project.id, senderId: me.id, body: text })
      .returning();

    await db.update(projects).set({ updatedAt: new Date() }).where(eq(projects.id, project.id));

    // Recipients: the project's customer + all admins, minus the sender.
    const admins = await db.select({ id: user.id }).from(user).where(eq(user.group, "admin"));
    const recipientIds = new Set<string>([project.customerId, ...admins.map((a) => a.id)]);
    recipientIds.delete(me.id);

    const senderName = me.group === "admin" ? "The studio" : me.name || me.email;
    const summary = `${senderName} sent you a message on your project.`;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";

    for (const recipientId of Array.from(recipientIds)) {
      const prefs = await getUserPrefsAndContact(recipientId);
      const isAdminRecipient = admins.some((a) => a.id === recipientId);
      const link = isAdminRecipient ? `/admin/projects/${project.id}` : `/projects/${project.id}`;

      // Notification/email failures must not fail the message send.
      try {
        await createNotification({ recipientId, type: "new_message", title: "New message", body: summary, link });
        if (prefs?.email && isEmailEnabled("new_message", prefs)) {
          await sendNotificationEmail(prefs.email, prefs.name ?? undefined, "new_message", "New message", summary, `${appUrl}${link}`);
        }
      } catch (err) {
        console.error("Failed to notify", recipientId, err);
      }
    }

    return NextResponse.json({ ok: true, message: msg }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
