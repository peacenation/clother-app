// Better Auth + server-side authorisation (replaces RLS — local Postgres has no RLS layer).
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db";
import { sendMail } from "./email/zeptomail";
import { escapeHtml } from "./html";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// An SMTP hiccup must not turn sign-up into a 500 after the user row already
// exists (retrying would then fail with "user already exists"). Log instead;
// the user can request another email.
async function sendAuthMail(opts: Parameters<typeof sendMail>[0]) {
  try {
    await sendMail(opts);
  } catch (err) {
    console.error(`[auth] failed to send "${opts.subject}" to ${opts.to}`, err);
  }
}

export const auth = betterAuth({
  baseURL: appUrl,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [appUrl],
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => {
      await sendAuthMail({
        to: user.email,
        subject: "Reset your Dej. by Ayodeji password",
        html: `<p>Hi ${escapeHtml(user.name || "there")},</p><p><a href="${escapeHtml(url)}">Reset your password</a>. This link expires soon.</p>`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendAuthMail({
        to: user.email,
        subject: "Verify your email — Dej. by Ayodeji",
        html: `<p>Hi ${escapeHtml(user.name || "there")},</p><p><a href="${escapeHtml(url)}">Verify your email</a> to continue.</p>`,
      });
    },
  },
  user: {
    additionalFields: {
      // input: false — clients can never set these via sign-up or update-user.
      // Roles are only changed server-side (e.g. accepting an admin invitation).
      group: { type: "string", defaultValue: "customer", input: false },
      adminType: { type: "string", required: false, input: false },
      market: { type: "string", required: false },
    },
  },
});

export type SessionUser = {
  id: string;
  email: string;
  name?: string | null;
  group: "customer" | "admin";
  adminType?: "designer" | "support" | null;
};

// Resolve the signed-in user for a Route Handler (null when signed out).
export async function getSessionUser(req: Request): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: req.headers });
  return (session?.user as unknown as SessionUser | undefined) ?? null;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Call at the top of every protected Route Handler / Server Action.
export function requireUser(user: SessionUser | null): SessionUser {
  if (!user) throw new HttpError(401, "Unauthenticated");
  return user;
}

export function requireAdmin(u: SessionUser, kinds: Array<"designer" | "support"> = ["designer", "support"]) {
  if (u.group !== "admin" || !u.adminType || !kinds.includes(u.adminType)) {
    throw new HttpError(403, "Admin access required");
  }
  return u;
}

// Project membership: the customer who owns it, or any admin.
export function canAccessProject(u: SessionUser, projectCustomerId: string) {
  return u.group === "admin" || u.id === projectCustomerId;
}

// Turn thrown HttpErrors into JSON responses; log anything unexpected.
export function errorResponse(err: unknown) {
  if (err instanceof HttpError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  console.error(err);
  return Response.json({ error: "Internal server error" }, { status: 500 });
}
