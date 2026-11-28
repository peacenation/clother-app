// Reconcile a Flutterwave transaction with our payments table.
// Used by both the webhook and the redirect callback; safe to call repeatedly.
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, projects } from "@/drizzle/schema";
import { verifyTransaction } from "@/lib/payments/flutterwave";
import { createNotification } from "@/lib/notifications";

export type SettleResult =
  | { state: "succeeded" | "failed" | "pending"; paymentId: string; projectId: string | null }
  | { state: "unknown" };

export async function settleTransaction(transactionId: string | number): Promise<SettleResult> {
  // Never trust the webhook/redirect payload — ask Flutterwave directly.
  const tx = await verifyTransaction(transactionId);

  const [payment] = await db.select().from(payments).where(eq(payments.providerRef, tx.tx_ref)).limit(1);
  if (!payment) return { state: "unknown" };

  // Already final: don't double-process.
  if (payment.status !== "pending") {
    return {
      state: payment.status === "succeeded" ? "succeeded" : "failed",
      paymentId: payment.id,
      projectId: payment.projectId,
    };
  }

  const amountMatches = Math.round(tx.amount * 100) === payment.amount && tx.currency === payment.currency;
  let status: "succeeded" | "failed" | "pending" = "pending";
  if (tx.status === "successful" && amountMatches) status = "succeeded";
  else if (tx.status === "failed" || (tx.status === "successful" && !amountMatches)) status = "failed";

  if (status !== "pending") {
    await db
      .update(payments)
      .set({ status, webhookState: { transactionId: tx.id, flwStatus: tx.status, amount: tx.amount, currency: tx.currency, amountMatches } })
      .where(eq(payments.id, payment.id));

    if (status === "succeeded" && payment.projectId) {
      const [project] = await db.select({ customerId: projects.customerId }).from(projects).where(eq(projects.id, payment.projectId)).limit(1);
      if (project) {
        await createNotification({
          recipientId: project.customerId,
          type: "payment_received",
          title: "Payment received",
          body: "Thank you — your payment has been confirmed.",
          link: `/projects/${payment.projectId}`,
        }).catch((err) => console.error("payment notification failed", err));
      }
    }
  }

  return { state: status, paymentId: payment.id, projectId: payment.projectId };
}
