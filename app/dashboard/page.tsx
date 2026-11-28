"use client";

import Link from "next/link";
import { useRoleGuard } from "../../lib/auth-client";
import NotificationBell from "@/components/NotificationBell";
import { useProjects } from "@/lib/use-projects";
import { fmtDate, projectTitle, STATUS_CLASS, STATUS_LABEL } from "@/lib/project-ui";

export default function CustomerDashboardPage() {
  const { session } = useRoleGuard("customer");
  const { projects, error } = useProjects(!!session);

  if (!session) return null;

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="micro">Dashboard</p>
          <h1 className="serif text-3xl text-wine-900 mt-1">Your projects</h1>
        </div>
        <NotificationBell />
      </div>

      <div className="flex items-center justify-between mb-4">
        <Link href="/request" className="bg-wine text-card px-5 py-2 rounded-sm font-bold text-sm hover:bg-wine-900 transition">
          New request
        </Link>
      </div>

      {error && <p className="text-danger text-sm">{error}</p>}
      {!projects && !error && <p className="text-muted text-sm">Loading your projects…</p>}
      {projects?.length === 0 && (
        <p className="text-muted text-sm">No projects yet — send us a request to get started.</p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {projects?.map((p) => (
          <Link key={p.id} href={`/projects/${p.id}`} className="block bg-card border border-line rounded-lg p-6 hover:border-wine-500 transition">
            <h3 className="serif text-lg text-wine-900 font-bold mb-2">{projectTitle(p)}</h3>
            <p className="text-sm text-muted mb-3 line-clamp-2">{p.brief.description}</p>
            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold ${STATUS_CLASS[p.status]}`}>
              {STATUS_LABEL[p.status]}
            </span>
            <p className="text-xs micro mt-3">Updated {fmtDate(p.updatedAt)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
