import { NextResponse } from "next/server";
import { and, count, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications } from "@/drizzle/schema";
import { errorResponse, getSessionUser, HttpError, requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const me = requireUser(await getSessionUser(req));
    const raw = Number(new URL(req.url).searchParams.get("limit") ?? "20");
    const limit = Number.isFinite(raw) ? Math.min(Math.max(Math.trunc(raw), 1), 100) : 20;

    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.recipientId, me.id))
      .orderBy(desc(notifications.createdAt))
      .limit(limit);

    const [{ unread }] = await db
      .select({ unread: count() })
      .from(notifications)
      .where(and(eq(notifications.recipientId, me.id), eq(notifications.read, false)));

    return NextResponse.json({ notifications: rows, unreadCount: unread });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const me = requireUser(await getSessionUser(req));
    const body = await req.json().catch(() => null);
    const { notificationId, markAll } = body ?? {};

    if (markAll === true) {
      await db
        .update(notifications)
        .set({ read: true, readAt: new Date() })
        .where(and(eq(notifications.recipientId, me.id), eq(notifications.read, false)));
    } else if (typeof notificationId === "string" && /^[0-9a-f-]{36}$/i.test(notificationId)) {
      await db
        .update(notifications)
        .set({ read: true, readAt: new Date() })
        .where(and(eq(notifications.id, notificationId), eq(notifications.recipientId, me.id)));
    } else {
      throw new HttpError(400, "Provide notificationId or markAll: true");
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
