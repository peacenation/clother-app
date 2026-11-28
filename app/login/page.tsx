"use client";

import { useSession, signIn, homeFor, safeCallback } from "../../lib/auth-client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function LoginPage() {
  const { session } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Once signed in (on load or after submit), go to the callback or the role's home.
  useEffect(() => {
    if (!session) return;
    const cb = new URLSearchParams(window.location.search).get("cb");
    router.replace(safeCallback(cb, homeFor(session.user.group)));
  }, [session, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signIn("email", { email, password });
      // useSession updates automatically; the effect above redirects.
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Invalid email or password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-paper px-6 py-12">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <span className="logo serif text-4xl text-wine">Dej.<span className="block font-sans text-[10px] tracking-[0.34em] mt-2">BY AYODEJI</span></span>
          <p className="micro mt-2">Sign in to your studio</p>
        </div>

        <div className="bg-card border border-line rounded-lg p-8 shadow">
          <form onSubmit={handleSubmit}>
            <label className="block" htmlFor="email">Email address</label>
            <input id="email" className="w-full border border-line rounded-sm p-3 mt-1" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="abie@example.com" />

            <label className="block mt-4" htmlFor="password">Password</label>
            <input id="password" className="w-full border border-line rounded-sm p-3 mt-1" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />

            {error && <p className="mt-2 text-danger text-sm" role="alert">{error}</p>}
            <p className="mt-4 text-xs muted">Forgot your password? We&apos;ll send a reset link.</p>

            <button className="btn btn-p w-full mt-6" disabled={submitting} type="submit">
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <p className="mt-6 text-center">
            New to Dej. by Ayodeji?{" "}
            <button type="button" className="btn btn-s mt-0" onClick={() => router.push("/signup")}>Create account</button>
          </p>
        </div>
      </div>
    </main>
  );
}
