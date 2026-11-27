import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export default async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const protectedPaths = ["/dashboard", "/projects", "/settings", "/admin"];
  const isProtected = protectedPaths.some(
    (path) => pathname === path || pathname.startsWith(path + "/")
  );
  const isAuthPage = pathname === "/login" || pathname === "/signup";

  if (!isProtected && !isAuthPage) {
    return NextResponse.next();
  }

  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (isProtected && !session?.user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("cb", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (isAuthPage && session?.user) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    return NextResponse.next();
  } catch (error) {
    console.error("Authentication middleware error:", error);

    if (isProtected) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    return NextResponse.next();
  }
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/projects/:path*",
    "/settings/:path*",
    "/admin/:path*",
    "/login",
    "/signup",
  ],
};
