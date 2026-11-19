import Link from "next/link";

// Shown for unknown URLs and for runs that don't exist or belong to someone else
// (same message for both, so it doesn't reveal which run ids exist).
export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-6 py-12">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-sm text-zinc-500">
        This page or run doesn&apos;t exist, or you don&apos;t have access to it.
      </p>
      <Link href="/" className="text-sm underline">
        Back to dashboard
      </Link>
    </main>
  );
}
