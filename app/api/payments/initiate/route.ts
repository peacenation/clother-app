import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments } from "@/drizzle/schema";
import { createIntent } from "@/lib/payments/flutterwave";
import { errorResponse, getSessionUser, HttpError, requireUser } from "@/lib/auth";
import { loadAccessibleProject } from "@/lib/projects";

export const dynamic = "force-dynamic";

const CURRENCIES = ["NGN", "GBP"] as const;
const MAX_MINOR = 100_000_000_00; // sanity cap: 100m major units

export async function POST(req: Request) {
  try {
    const me = requireUser(await getSessionUser(req));
    if (me.group !== "customer") throw new HttpError(403, "Only customers can make payments");

    const body = await req.json().catch(() => null);
    const project = await loadAccessibleProject(me, body?.projectId);

    const { amountMinor, currency } = body ?? {};
    if (!Number.isInteger(amountMinor) || amountMinor <= 0 || amountMinor > MAX_MINOR) {
      throw new HttpError(400, "amountMinor must be a positive integer (minor units)");
    }
    if (!CURRENCIES.includes(currency)) throw new HttpError(400, "currency must be NGN or GBP");

    // NOTE: once a quotes table exists, take amount/currency from the accepted
    // quote instead of the request body.
    const txRef = `dej-${randomUUID()}`;
    const [payment] = await db
      .insert(payments)
      .values({
        projectId: project.id,
        quoteId: typeof body?.quoteId === "string" ? body.quoteId : null,
        providerRef: txRef,
        amount: amountMinor,
        currency,
        status: "pending",
        idempotencyKey: txRef,
      })
      .returning();

    try {
      const link = await createIntent({
        txRef,
        amountMinor,
        currency,
        customer: { email: me.email, name: me.name ?? undefined },
        redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL}/payments/callback`,
        title: "Dej. by Ayodeji",
      });
      return NextResponse.json({ paymentLink: link, txRef });
    } catch (err) {
      await db.update(payments).set({ status: "failed" }).where(eq(payments.id, payment.id));
      throw err;
    }
  } catch (err) {
    return errorResponse(err);
  }
}
