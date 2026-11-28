"use client";

import { createAuthClient } from "better-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Only create the client in the browser. On the server (SSR / build-time
// prerender) there is no user session to read, and creating it there makes
// every page fetch NEXT_PUBLIC_APP_URL/api/auth/get-session during
// `next build` — slow or hanging when the live site is down mid-deploy.
const isBrowser = typeof window !== "undefined";
const authClient = isBrowser ? createAuthClient({ baseURL: window.location.origin }) : null;

function client() {
  if (!authClient) throw new Error("Auth client is only available in the browser");
  return authClient;
}

export type ClotherSession = {
  user: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
    group: "customer" | "admin";
    adminType?: "designer" | "support" | null;
    market?: string | null;
    image?: string | null;
  };
  session: Record<string, unknown>;
};

export function useSession() {
  // isBrowser is constant per environment, so the hook call order is stable.
  if (!authClient) return { session: null, loading: true, error: null };
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const state = authClient.useSession();

  return {
    session: (state.data ?? null) as unknown as ClotherSession | null,
    loading: state.isPending,
    error: state.error,
  };
}

export const homeFor = (group?: string) => (group === "admin" ? "/admin" : "/dashboard");

// Only allow same-site relative callback paths (prevents open redirects).
export function safeCallback(cb: string | null | undefined, fallback: string) {
  return cb && cb.startsWith("/") && !cb.startsWith("//") ? cb : fallback;
}

// Client-side guard for role-restricted pages. Waits for the session to load,
// sends signed-out users to /login and wrong-role users to their own home.
// Returns the session only when it matches the required role.
export function useRoleGuard(role: "customer" | "admin") {
  const { session, loading } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!session) {
      router.replace("/login?cb=" + encodeURIComponent(window.location.pathname));
    } else if (session.user.group !== role) {
      router.replace(homeFor(session.user.group));
    }
  }, [loading, session, role, router]);

  return {
    session: session && session.user.group === role ? session : null,
    loading,
  };
}

// better-auth returns { data, error } instead of throwing — normalise to throw
// so callers' try/catch actually sees failures.
async function unwrap<T>(p: Promise<{ data: T | null; error: { message?: string; status?: number } | null }>) {
  const { data, error } = await p;
  if (error) throw new Error(error.message || "Request failed");
  return data as T;
}

export function signIn(
  provider: string,
  options: { email: string; password: string; callbackURL?: string }
) {
  if (provider !== "email") {
    return Promise.reject(new Error("Unsupported sign-in method."));
  }
  return unwrap(client().signIn.email(options));
}

export function signUp(options: {
  email: string;
  password: string;
  name?: string;
  callbackURL?: string;
}) {
  return unwrap(
    client().signUp.email({
      email: options.email,
      password: options.password,
      name: options.name || options.email.split("@")[0],
      callbackURL: options.callbackURL,
    })
  );
}

export function signOut() {
  return unwrap(client().signOut());
}
