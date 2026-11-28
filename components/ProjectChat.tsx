"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import NotificationBell from "@/components/NotificationBell";
import { fetchJson, projectTitle, STATUS_CLASS, STATUS_LABEL, type ProjectRow } from "@/lib/project-ui";

type Message = {
  id: string;
  body: string;
  attachmentUrl: string | null;
  createdAt: string;
  senderId: string;
  senderName: string | null;
  senderEmail: string;
  senderGroup: string;
  senderAdminType: string | null;
};

const POLL_MS = 10_000;

function roleOf(m: Message): "customer" | "designer" | "support" {
  if (m.senderGroup !== "admin") return "customer";
  return m.senderAdminType === "support" ? "support" : "designer";
}

const ROLE_LABEL = { customer: "Client", designer: "Lead Designer", support: "Support" };
const ROLE_CLASS = {
  customer: "bg-[#F3E8C8] text-[#7A5410]",
  designer: "bg-[#E3EAFB] text-[#2B4C8A]",
  support: "bg-[#EFE0E2] text-[#4B1F2E]",
};

export default function ProjectChat({
  projectId,
  currentUserId,
  viewer,
}: {
  projectId: string;
  currentUserId: string;
  viewer: "customer" | "admin";
}) {
  const [project, setProject] = useState<ProjectRow | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadError, setLoadError] = useState("");
  const [sendError, setSendError] = useState("");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async () => {
    const data = await fetchJson<{ messages: Message[] }>(`/api/messages?projectId=${encodeURIComponent(projectId)}`);
    setMessages(data.messages);
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    fetchJson<{ project: ProjectRow }>(`/api/projects/${encodeURIComponent(projectId)}`)
      .then((d) => !cancelled && setProject(d.project))
      .catch((e) => !cancelled && setLoadError(e.message));
    loadMessages().catch((e) => !cancelled && setLoadError(e.message));

    const timer = setInterval(() => loadMessages().catch(() => {}), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [projectId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = input.trim();
    if (!body || sending) return;
    setSending(true);
    setSendError("");
    try {
      await fetchJson("/api/messages", { method: "POST", body: JSON.stringify({ projectId, body }) });
      setInput("");
      await loadMessages();
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Message failed to send.");
    } finally {
      setSending(false);
    }
  };

  if (loadError) {
    return (
      <div className="p-10 text-center">
        <p className="text-danger">{loadError}</p>
        <Link href={viewer === "admin" ? "/admin/projects" : "/projects"} className="btn btn-s mt-4 inline-block">
          Back to projects
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-[70vh]">
      <header className="border-b border-line p-4 bg-card flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-wine-100 border border-line flex items-center justify-center text-wine-700 font-bold serif">
            {project ? project.brief.garmentType.charAt(0).toUpperCase() : "…"}
          </div>
          <div>
            <h1 className="serif text-xl text-wine-900 font-bold">{project ? projectTitle(project) : "Loading…"}</h1>
            <p className="text-xs micro">
              {viewer === "admin"
                ? project?.customerName || project?.customerEmail || ""
                : "Studio: Dej. by Ayodeji"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <NotificationBell />
          {project && (
            <span className={`text-xs font-bold px-2 py-1 rounded ${STATUS_CLASS[project.status]}`}>
              {STATUS_LABEL[project.status]}
            </span>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && <p className="text-center text-sm text-muted py-10">No messages yet. Say hello!</p>}
        {messages.map((m) => {
          const mine = m.senderId === currentUserId;
          const role = roleOf(m);
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] p-3 rounded-2xl shadow-sm ${mine ? "bg-wine text-card" : "bg-card border border-line text-ink"}`}>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${ROLE_CLASS[role]}`}>
                    {mine ? "You" : role === "customer" ? m.senderName || "Client" : `Studio (${ROLE_LABEL[role]})`}
                  </span>
                  <span className={`text-[10px] ${mine ? "text-card/70" : "text-muted"}`}>
                    {new Date(m.createdAt).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.body}</p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} className="p-4 border-t border-line bg-card">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Write a message…"
            rows={1}
            className="flex-1 border border-line rounded-lg p-3 text-sm focus:outline-none focus:border-wine-500 resize-none"
            maxLength={1000}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="bg-wine text-card px-5 py-3 rounded-lg font-bold text-sm disabled:opacity-50 hover:bg-wine-900 transition"
          >
            {sending ? "Sending…" : "Send"}
          </button>
        </div>
        {sendError && <p className="text-xs text-danger mt-2" role="alert">{sendError}</p>}
        <p className="text-[10px] text-muted mt-2">
          {viewer === "admin"
            ? "Messages are stamped with your name and role. Chat is private to the client and authorised staff."
            : "Studio staff can read and reply. Messages are private to you and the studio team."}
        </p>
      </form>
    </div>
  );
}
