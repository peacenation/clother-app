"use client";

import Link from "next/link";
import { useRoleGuard } from "../../lib/auth-client";
import { useProjects } from "@/lib/use-projects";
import { fmtDate, projectTitle, STATUS_CLASS, STATUS_LABEL } from "@/lib/project-ui";

export default function CustomerProjectsPage() {
  const { session } = useRoleGuard("customer");
  const { projects, error } = useProjects(!!session);

  if (!session) return null;

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <div>
        <p className="micro">My projects</p>
        <h1 className="serif text-3xl text-wine-900 mt-1">All projects</h1>
      </div>

      {error && <p className="text-danger text-sm">{error}</p>}
      {!projects && !error && <p className="text-muted text-sm">Loading…</p>}
      {projects?.length === 0 && (
        <p className="text-muted text-sm">
          No projects yet. <Link href="/request" className="text-wine underline">Start a request</Link>.
        </p>
      )}

      {projects && projects.length > 0 && (
        <table className="w-full text-left border border-line">
          <thead>
            <tr className="border-b border-line">
              <th className="p-3 text-xs tracking-wider uppercase text-muted">Project</th>
              <th className="p-3 text-xs tracking-wider uppercase text-muted">Status</th>
              <th className="p-3 text-xs tracking-wider uppercase text-muted">Updated</th>
              <th className="p-3 text-xs tracking-wider uppercase text-muted">Action</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id} className="border-b border-line hover:bg-[#F8F3E8]">
                <td className="p-3">{projectTitle(p)}</td>
                <td className="p-3">
                  <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold ${STATUS_CLASS[p.status]}`}>
                    {STATUS_LABEL[p.status]}
                  </span>
                </td>
                <td className="p-3 text-muted">{fmtDate(p.updatedAt)}</td>
                <td className="p-3">
                  <Link href={`/projects/${p.id}`} className="text-xs font-bold text-wine underline decoration-wine/30 hover:decoration-wine">
                    Open
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
