import { Suspense } from "react";
import { signOut } from "@/app/actions/auth";
import { PrdForm } from "@/components/prd-form";
import { RunList } from "@/components/run-list";
import { requireUser } from "@/lib/auth";
import { getRecentRuns } from "@/lib/run-queries";

// The createRun Server Action runs on this page, and after() keeps running the
// agents only until this limit. 300s is the maximum on Vercel's Hobby plan.
export const maxDuration = 300;

// The heading is static and loads instantly; the parts that need the user stream in.
export default function DashboardPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-10 px-6 py-12">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">PRD to blog post</h1>
          <p className="text-sm text-zinc-500">
            Four AI agents research, write, fact-check and edit your post.
          </p>
        </div>
        <Suspense>
          <AccountMenu />
        </Suspense>
      </header>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">New run</h2>
        <PrdForm />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Recent runs</h2>
        <Suspense
          fallback={<p className="text-sm text-zinc-500">Loading runs...</p>}
        >
          <RecentRuns />
        </Suspense>
      </section>
    </main>
  );
}

async function AccountMenu() {
  const user = await requireUser();
  return (
    <form action={signOut} className="flex items-center gap-3 text-sm">
      <span className="hidden text-zinc-500 sm:inline">{user.email}</span>
      <button type="submit" className="underline">
        Sign out
      </button>
    </form>
  );
}

// Errors are not caught here: they go to app/error.tsx. (Catching them would
// also swallow the signal Next.js uses while prerendering the static shell.)
async function RecentRuns() {
  return <RunList runs={await getRecentRuns()} />;
}
