"use client";

import { useSession } from "../../../../lib/auth-client";
import { useEffect, useState, useRef } from "react";
import { useParams, useRouter, usePathname } from "next/navigation";

type Message = {
  id: string;
  body: string;
  senderId: string;
  senderName: string;
  senderRole: "customer" | "designer" | "support";
  createdAt: string;
  attachmentUrl?: string;
};

const MOCK_MESSAGES: Message[] = [
  {
    id: "m1",
    body: "I love the champagne swatch — can we keep the neckline modest?",
    senderId: "cust-1",
    senderName: "Abie Johnson",
    senderRole: "customer",
    createdAt: "2026-10-20T09:12:00Z",
  },
  {
    id: "m2",
    body: "Noted — I've updated the sketch with a higher neckline. See attached.",
    senderId: "staff-1",
    senderName: "Adaeze Okonkwo",
    senderRole: "designer",
    createdAt: "2026-10-20T10:03:00Z",
    attachmentUrl: "/clother-demo/sketch-v2.jpg",
  },
  {
    id: "m3",
    body: "Fabric is in stock. Shall I book the fitting for Thursday?",
    senderId: "staff-2",
    senderName: "Temi Adebayo",
    senderRole: "support",
    createdAt: "2026-10-20T14:45:00Z",
  },
];

export default function ProjectChatPage() {
  const { session } = useSession();
  const { id } = useParams();
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>(MOCK_MESSAGES);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!session || session.user.group !== "admin") {
      router.push("/login?cb=" + encodeURIComponent("/admin/projects/" + id));
    }
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session, id, messages.length, router]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !session?.user) return;
    setSending(true);
    const newMsg: Message = {
      id: "m-" + Date.now(),
      body: input,
      senderId: session.user.id,
      senderName: session.user.name ?? session.user.email ?? "Staff",
      senderRole: session.user.adminType === "support" ? "support" : "designer",
      createdAt: new Date().toISOString(),
    };
    setMessages([...messages, newMsg]);
    setInput("");
    setSending(false);
  };

  const roleLabel = (role: string) => {
    if (role === "customer") return "Client";
    if (role === "designer") return "Lead Designer";
    return "Support";
  };

  const roleColor = (role: string) => {
    if (role === "customer") return "bg-[#F3E8C8] text-[#7A5410]";
    if (role === "designer") return "bg-[#E3EAFB] text-[#2B4C8A]";
    return "bg-[#EFE0E2] text-[#4B1F2E]";
  };

  const isMine = (m: Message) => m.senderId === session?.user?.id;

  return (
    <div className="flex flex-col h-full">
      <header className="border-b border-line p-4 bg-card flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-wine-100 flex items-center justify-center text-wine-700 font-bold serif">
            C
          </div>
          <div>
            <h1 className="serif text-xl text-wine-900 font-bold">Project {id?.slice(0, 8)}</h1>
            <p className="text-xs micro">Champagne gold bespoke dress · Abie Johnson</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-wine px-2 py-1 rounded bg-[#EFE0E2] text-[#4B1F2E]">
            Active
          </span>
          <button className="text-xs font-bold text-wine underline decoration-wine/30 hover:decoration-wine">
            View project
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-4" ref={scrollRef}>
        {messages.map((m) => {
          const mine = isMine(m);
          return (
            <div
              key={m.id}
              className={`flex ${mine ? "justify-end" : "justify-start"} max-w-[85%]`}
            >
              <div className={`p-3 rounded-2xl ${
                mine
                  ? "bg-wine text-card"
                  : "bg-card border border-line text-ink"
              } shadow-sm`}>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${roleColor(m.senderRole)}`}>
                    {m.senderName}
                  </span>
                  <span className="text-[10px] text-muted">{new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                  {mine && <span className="text-[10px] text-card/60">You</span>}
                </div>
                <p className="text-sm leading-relaxed">{m.body}</p>
                {m.attachmentUrl && (
                  <div className="mt-2">
                    <a href={m.attachmentUrl} className="text-xs font-bold text-wine underline decoration-wine/30 hover:decoration-wine flex items-center gap-1">
                      📎 View attachment
                    </a>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={scrollRef} />
      </div>

      <form onSubmit={handleSend} className="p-4 border-t border-line bg-card">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Write a message…"
            rows={1}
            className="flex-1 border border-line rounded-lg p-3 text-sm focus:outline-none focus:border-wine-500 resize-none"
            maxLength={1000}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="bg-wine text-card px-5 py-3 rounded-lg font-bold text-sm disabled:opacity-50 hover:bg-[#3E1522] transition"
          >
            {sending ? "Sending…" : "Send"}
          </button>
        </div>
        <p className="text-[10px] text-muted mt-2">
          Messages are stamped with your name and role. Chat is private to the client and authorised staff.
        </p>
      </form>
    </div>
  );
}
