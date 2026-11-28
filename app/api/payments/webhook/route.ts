import { NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/payments/flutterwave";
import { settleTransaction } from "@/lib/payments/settle";

export const dynamic = "force-dynamic";

// Flutterwave webhook endpoint. Verifies the shared secret hash, then
// re-verifies the transaction with Flutterwave before updating the DB.
export async function POST(req: Request) {
  if (!verifyWebhookSignature(req.headers.get("verif-hash"))) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const payload = await req.json().catch(() => null);
  const transactionId = payload?.data?.id;
  if (!transactionId) {
    return NextResponse.json({ received: true, ignored: "no transaction id" });
  }

  try {
    const result = await settleTransaction(transactionId);
    return NextResponse.json({ received: true, state: result.state });
  } catch (err) {
    console.error("Flutterwave webhook processing failed", err);
    // Non-2xx makes Flutterwave retry later.
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
