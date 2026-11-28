import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, user } from "@/drizzle/schema";
import { errorResponse, getSessionUser, HttpError, requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const projectColumns = {
  id: projects.id,
  customerId: projects.customerId,
  brief: projects.brief,
  status: projects.status,
  createdAt: projects.createdAt,
  updatedAt: projects.updatedAt,
  customerName: user.name,
  customerEmail: user.email,
};

// Customers see their own projects; admins see all (optionally ?customerId=).
export async function GET(req: Request) {
  try {
    const me = requireUser(await getSessionUser(req));
    const requested = new URL(req.url).searchParams.get("customerId");
    const customerId = me.group === "admin" ? requested : me.id;

    const query = db
      .select(projectColumns)
      .from(projects)
      .innerJoin(user, eq(user.id, projects.customerId))
      .orderBy(desc(projects.updatedAt));

    const rows = customerId ? await query.where(eq(projects.customerId, customerId)) : await query;
    return NextResponse.json({ projects: rows });
  } catch (err) {
    return errorResponse(err);
  }
}

const str = (v: unknown, max: number) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;
const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined;

// Customers create a project from a brief.
export async function POST(req: Request) {
  try {
    const me = requireUser(await getSessionUser(req));
    if (me.group !== "customer") throw new HttpError(403, "Only customers can submit requests");

    const body = await req.json().catch(() => null);
    const garmentType = str(body?.garmentType, 64);
    const occasion = str(body?.occasion, 200);
    const description = str(body?.description, 4000);
    const deadline = str(body?.deadline, 10);

    if (!garmentType || !occasion || !description) {
      throw new HttpError(400, "garmentType, occasion and description are required");
    }
    if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      throw new HttpError(400, "deadline must be YYYY-MM-DD");
    }

    const budgetMin = num(body?.budgetMin);
    const budgetMax = num(body?.budgetMax);
    if (budgetMin !== undefined && budgetMax !== undefined && budgetMin > budgetMax) {
      throw new HttpError(400, "budgetMin cannot exceed budgetMax");
    }

    const [project] = await db
      .insert(projects)
      .values({
        customerId: me.id,
        brief: {
          garmentType,
          occasion,
          style: str(body?.style, 200) ?? "",
          description,
          budgetMin,
          budgetMax,
          deadline,
        },
      })
      .returning();

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
