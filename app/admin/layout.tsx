"use client";

import { useRoleGuard, signOut } from "../../lib/auth-client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import NotificationBell from "@/components/NotificationBell";

const NAV = [
  { key: "dashboard", label: "Dashboard", icon: "📊", href: "/admin" },
  { key: "requests", label: "Requests", icon: "📝", href: "/admin/requests" },
  { key: "projects", label: "Projects", icon: "👗", href: "/admin/projects" },
  { key: "bookings", label: "Bookings", icon: "📅", href: "/admin/bookings" },
  { key: "quotes", label: "Quotes", icon: "🧾", href: "/admin/quotes" },
  { key: "payments", label: "Payments", icon: "💳", href: "/admin/payments" },
  { key: "portfolio", label: "Portfolio", icon: "🖼️", href: "/admin/portfolio" },
  { key: "services", label: "Services", icon: "✂️", href: "/admin/services" },
  { key: "reviews", label: "Reviews", icon: "★", href: "/admin/reviews" },
  { key: "cases", label: "Support Cases", icon: "⚠️", href: "/admin/cases" },
  { key: "audit", label: "Audit Log", icon: "📋", href: "/admin/audit" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { session } = useRoleGuard("admin");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Close the mobile drawer on navigation.
  useEffect(() => setOpen(false), [pathname]);

  if (!session) return null;

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/");

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      window.location.href = "/login";
    }
  };

  return (
    <div className="flex min-h-screen bg-paper text-ink">
      {open && <div className="fixed inset-0 bg-black/30 z-40 md:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={`w-64 bg-wine text-card shrink-0 border-r border-white/10 fixed left-0 top-0 bottom-0 z-50 overflow-y-auto transition-transform md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-5 border-b border-white/10">
          <span className="serif text-2xl font-bold">Dej.<span className="block font-sans text-[10px] tracking-[0.34em] mt-2">BY AYODEJI</span></span>
          <p className="micro mt-1 !text-card/60">ADMIN</p>
        </div>
        <nav className="p-4">
          {NAV.map((n) => (
            <Link
              key={n.key}
              href={n.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-sm text-sm ${
                isActive(n.href) ? "bg-white/15 text-card font-semibold" : "text-card/85 hover:bg-white/10"
              }`}
            >
              <span className="w-5">{n.icon}</span>
              {n.label}
            </Link>
          ))}
          <div className="mt-8 pt-4 border-t border-white/10">
            <button
              className="w-full flex items-center gap-3 px-4 py-3 rounded-sm text-sm text-card/85 hover:bg-white/10 disabled:opacity-50"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              🚪 {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </nav>
      </aside>

      <main className="flex-1 min-w-0 md:pl-64">
        <header className="border-b border-line px-4 py-4 bg-card sticky top-0 z-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              className="md:hidden bg-wine text-card rounded-sm px-3 py-1.5 text-sm font-bold"
              onClick={() => setOpen(!open)}
              aria-label="Toggle menu"
              aria-expanded={open}
            >
              ☰
            </button>
            <span className="serif text-xl font-bold text-wine-900">Dej.</span>
            <span className="micro">Admin</span>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <div className="flex items-center gap-2 bg-wine-100 border border-wine-200 rounded-sm px-3 py-1.5">
              <span className="w-6 h-6 rounded-full bg-wine-700 text-card flex items-center justify-center text-[10px] font-bold">
                {(session.user.name || session.user.email || "?").charAt(0).toUpperCase()}
              </span>
              <span className="hidden sm:inline text-xs text-wine-900 font-semibold">
                {session.user.name || session.user.email}
              </span>
              <span className="text-[10px] text-wine-500 font-medium uppercase">
                {session.user.adminType === "designer" ? "Lead Designer" : "Support"}
              </span>
            </div>
          </div>
        </header>

        <div className="p-6 md:p-10">{children}</div>
      </main>
    </div>
  );
}
