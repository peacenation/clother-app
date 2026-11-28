"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRoleGuard } from "../../../lib/auth-client";
import { useProjects } from "@/lib/use-projects";
import { fmtDate, projectTitle, STATUS_CLASS, STATUS_LABEL, type ProjectStatus } from "@/lib/project-ui";

const FILTERS: Array<{ key: "all" | ProjectStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "awaiting_confirmation", label: "Awaiting confirmation" },
  { key: "in_progress", label: "In progress" },
  { key: "awaiting_approval", label: "Awaiting approval" },
  { key: "completed", label: "Completed" },
];

export default function AdminProjectsPage() {
  const { session } = useRoleGuard("admin");
  const { projects, error } = useProjects(!!session);
  const [filter, setFilter] = useState<"all" | ProjectStatus>("all");

  const visible = useMemo(
    () => (projects ?? []).filter((p) => filter === "all" || p.status === filter),
    [projects, filter]
  );

  if (!session) return null;

  return (
    <div className="space-y-6">
      <div>
        <p className="micro">Projects</p>
        <h1 className="serif text-2xl text-wine-900 mt-1">All projects</h1>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-line">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition ${
              filter === f.key ? "border-wine text-wine" : "border-transparent text-muted hover:text-wine"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <p className="text-danger text-sm">{error}</p>}
      {!projects && !error && <p className="text-muted text-sm">Loading…</p>}
      {projects && visible.length === 0 && <p className="text-muted text-sm">No projects in this view.</p>}

      {visible.length > 0 && (
        <div className="bg-card border border-line rounded-lg overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="p-3 text-xs tracking-wider uppercase text-muted">Project</th>
                <th className="p-3 text-xs tracking-wider uppercase text-muted">Client</th>
                <th className="p-3 text-xs tracking-wider uppercase text-muted">Status</th>
                <th className="p-3 text-xs tracking-wider uppercase text-muted">Needed by</th>
                <th className="p-3 text-xs tracking-wider uppercase text-muted">Updated</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0 hover:bg-[#F8F3E8]">
                  <td className="p-3">
                    <Link href={`/admin/projects/${p.id}`} className="font-semibold text-wine-900 hover:underline">
                      {projectTitle(p)}
                    </Link>
                  </td>
                  <td className="p-3">{p.customerName || p.customerEmail}</td>
                  <td className="p-3">
                    <span className={`inline-flex px-2 py-1 rounded-full text-xs font-bold ${STATUS_CLASS[p.status]}`}>
                      {STATUS_LABEL[p.status]}
                    </span>
                  </td>
                  <td className="p-3 text-muted">{p.brief.deadline ? fmtDate(p.brief.deadline) : "—"}</td>
                  <td className="p-3 text-muted">{fmtDate(p.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
