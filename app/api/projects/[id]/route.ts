import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, user } from "@/drizzle/schema";
import { canAccessProject, errorResponse, getSessionUser, HttpError, requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request, { params }: { params: { id: string } }) {
  try {
    const me = requireUser(await getSessionUser(req));
    if (!UUID.test(params.id)) throw new HttpError(404, "Project not found");

    const [project] = await db
      .select({
        id: projects.id,
        customerId: projects.customerId,
        brief: projects.brief,
        status: projects.status,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
        customerName: user.name,
        customerEmail: user.email,
      })
      .from(projects)
      .innerJoin(user, eq(user.id, projects.customerId))
      .where(eq(projects.id, params.id))
      .limit(1);

    // 404 (not 403) so project IDs can't be probed.
    if (!project || !canAccessProject(me, project.customerId)) {
      throw new HttpError(404, "Project not found");
    }
    return NextResponse.json({ project });
  } catch (err) {
    return errorResponse(err);
  }
}
