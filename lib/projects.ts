import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects } from "@/drizzle/schema";
import { canAccessProject, HttpError, type SessionUser } from "@/lib/auth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Load a project and enforce membership. Throws 404 for both "missing" and
// "not yours" so project IDs can't be probed.
export async function loadAccessibleProject(me: SessionUser, projectId: unknown) {
  if (typeof projectId !== "string" || !UUID.test(projectId)) {
    throw new HttpError(404, "Project not found");
  }
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project || !canAccessProject(me, project.customerId)) {
    throw new HttpError(404, "Project not found");
  }
  return project;
}
