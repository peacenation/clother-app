import Link from "next/link";

export default function InviteAcceptPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
      <div className="text-6xl text-muted mb-4">👋</div>
      <h1 className="serif text-3xl text-wine-900">Join the studio</h1>
      <p className="mt-2 text-muted max-w-md">
        You&rsquo;ve been invited to join Dej. by Ayodeji as a staff member for bespoke formalwear.
        Create your account to access project chat and client communications.
      </p>
      <Link
        href="/signup?role=staff"
        className="mt-6 inline-block bg-wine text-card px-8 py-3 rounded-sm font-bold hover:bg-[#3E1522] transition"
      >
        Create account
      </Link>
    </div>
  );
}
