import Link from "next/link";
import { settleTransaction } from "@/lib/payments/settle";

export const dynamic = "force-dynamic";

// Flutterwave redirects here with ?status=&tx_ref=&transaction_id=
export default async function PaymentCallbackPage({
  searchParams,
}: {
  searchParams: { status?: string; tx_ref?: string; transaction_id?: string };
}) {
  let state: "succeeded" | "failed" | "pending" | "unknown" = "unknown";
  let projectId: string | null = null;

  if (searchParams.status === "cancelled") {
    state = "failed";
  } else if (searchParams.transaction_id && /^\d+$/.test(searchParams.transaction_id)) {
    try {
      const result = await settleTransaction(searchParams.transaction_id);
      state = result.state;
      if (result.state !== "unknown") projectId = result.projectId;
    } catch (err) {
      console.error("Payment callback verification failed", err);
      state = "pending";
    }
  }

  const copy = {
    succeeded: { title: "Payment confirmed", body: "Thank you — your payment has been received." },
    failed: { title: "Payment not completed", body: "Your payment was cancelled or declined. You have not been charged." },
    pending: { title: "Payment processing", body: "We're confirming your payment. You'll get a notification once it clears." },
    unknown: { title: "Payment not found", body: "We couldn't match this payment. If you were charged, please contact the studio." },
  }[state];

  return (
    <main className="min-h-screen flex items-center justify-center bg-paper px-6">
      <div className="max-w-md w-full bg-card border border-line rounded-lg p-8 text-center">
        <p className="micro">Payments</p>
        <h1 className="serif text-3xl text-wine-900 mt-2">{copy.title}</h1>
        <p className="mt-3 text-muted">{copy.body}</p>
        <Link href={projectId ? `/projects/${projectId}` : "/dashboard"} className="btn btn-p mt-6 inline-block">
          {projectId ? "Back to your project" : "Go to dashboard"}
        </Link>
      </div>
    </main>
  );
}
