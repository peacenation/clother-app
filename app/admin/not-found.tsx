import Link from "next/link";

// Rendered inside the admin layout, which already guards access.
export default function AdminNotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      <div className="text-6xl text-muted mb-4">🧵</div>
      <h1 className="serif text-3xl text-wine-900">Page not found</h1>
      <p className="mt-2 text-muted">That admin page doesn&apos;t exist.</p>
      <Link href="/admin" className="mt-6 bg-wine text-card px-6 py-2 rounded-sm font-bold hover:bg-wine-900 transition">
        Back to dashboard
      </Link>
    </div>
  );
}
