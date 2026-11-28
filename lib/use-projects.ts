"use client";

import { useEffect, useState } from "react";
import { fetchJson, type ProjectRow } from "@/lib/project-ui";

export function useProjects(enabled: boolean) {
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchJson<{ projects: ProjectRow[] }>("/api/projects")
      .then((d) => !cancelled && setProjects(d.projects))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { projects, error };
}
