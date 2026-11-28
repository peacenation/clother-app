import { NextRequest, NextResponse } from "next/server";

// Middleware runs on the Edge runtime, which cannot load `pg` / the database.
// So we never import "@/lib/auth" here — we ask the Better Auth route
// handler (Node runtime) for the session over HTTP instead.

const CUSTOMER_PATHS = ["/dashboard", "/projects", "/request", "/book", "/quotes", "/settings"];
const ADMIN_PATHS = ["/admin"];

const matches = (pathname: string, paths: string[]) =>
  paths.some((p) => pathname === p || pathname.startsWith(p + "/"));

type SessionPayload = { user?: { id: string; group?: string } } | null;

async function getSession(request: NextRequest): Promise<SessionPayload> {
  const cookie = request.headers.get("cookie");
  if (!cookie || !cookie.includes("better-auth.session_token")) return null;

  const res = await fetch(new URL("/api/auth/get-session", request.nextUrl.origin), {
    headers: { cookie },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as SessionPayload;
}

export default async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdminPath = matches(pathname, ADMIN_PATHS);
  const isCustomerPath = matches(pathname, CUSTOMER_PATHS);
  const isAuthPage = pathname === "/login" || pathname === "/signup";

  let session: SessionPayload = null;
  try {
    session = await getSession(request);
  } catch (error) {
    console.error("Authentication middleware error:", error);
  }

  const user = session?.user;
  const home = user?.group === "admin" ? "/admin" : "/dashboard";

  if ((isAdminPath || isCustomerPath) && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("cb", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Wrong role for this area → send them to their own home.
  if (user && isAdminPath && user.group !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  if (user && isCustomerPath && user.group === "admin") {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  if (isAuthPage && user) {
    return NextResponse.redirect(new URL(home, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/projects/:path*",
    "/request/:path*",
    "/book/:path*",
    "/quotes/:path*",
    "/settings/:path*",
    "/admin/:path*",
    "/login",
    "/signup",
  ],
};
