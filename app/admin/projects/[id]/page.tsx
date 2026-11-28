"use client";

import { useParams } from "next/navigation";
import { useRoleGuard } from "../../../../lib/auth-client";
import ProjectChat from "@/components/ProjectChat";

export default function AdminProjectChatPage() {
  const { session } = useRoleGuard("admin");
  const { id } = useParams<{ id: string }>();

  if (!session) return null;
  return <ProjectChat projectId={id} currentUserId={session.user.id} viewer="admin" />;
}
