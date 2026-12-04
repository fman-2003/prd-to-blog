import { Suspense, type ReactNode } from "react";
import { signOut } from "@/app/actions/auth";
import { Brand } from "@/components/brand";
import { LogOutIcon } from "@/components/icons";
import {
  NavLinks,
  NavList,
  RecentRunLinks,
  SidebarFrame,
} from "@/components/sidebar";
import { SpotlightTracker } from "@/components/spotlight";
import { requireUser } from "@/lib/auth";
import { getRecentRuns } from "@/lib/run-queries";

// Every signed-in page sits in this frame: the sidebar on the left, the page
// on the right. "(app)" is a route group: it adds a shared layout without
// adding "/app" to the URL. The login page lives outside it.
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#content"
        className="sr-only rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to content
      </a>

      {/* Dots behind every page, fading out from the top right, where the
          blue light is (body background in app/globals.css). */}
      <div
        aria-hidden="true"
        className="bg-dots pointer-events-none fixed inset-0 -z-10 mask-[radial-gradient(ellipse_90%_70%_at_75%_0%,black,transparent_70%)]"
      />
      <SpotlightTracker />

      <SidebarFrame>
        <div className="hidden h-16 shrink-0 items-center px-5 md:flex">
          <Brand />
        </div>

        <nav aria-label="Main" className="px-3 pt-3 md:pt-0">
          {/* Static links first; the active one is marked once the URL is known. */}
          <Suspense fallback={<NavList current={null} />}>
            <NavLinks />
          </Suspense>
        </nav>

        <nav
          aria-labelledby="recent-runs"
          className="mt-6 min-h-0 flex-1 overflow-y-auto px-3"
        >
          <h2
            id="recent-runs"
            className="mb-1 px-3 text-xs font-medium tracking-wider text-muted/80 uppercase"
          >
            Recent runs
          </h2>
          <Suspense fallback={<RecentRunsSkeleton />}>
            <RecentRuns />
          </Suspense>
        </nav>

        <div className="border-t border-line p-3">
          <Suspense fallback={<div className="h-9" />}>
            <Account />
          </Suspense>
        </div>
      </SidebarFrame>

      <div className="md:pl-64">
        <main
          id="content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl px-5 py-8 focus:outline-none md:px-10 md:py-12"
        >
          {children}
        </main>
      </div>
    </>
  );
}

// Same query as the /runs page (shared per request), cut to the newest 6.
async function RecentRuns() {
  const runs = await getRecentRuns();
  return <RecentRunLinks runs={runs.slice(0, 6)} />;
}

function RecentRunsSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-2 px-3 py-1">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="h-4 rounded bg-panel-2 motion-safe:animate-pulse"
        />
      ))}
    </div>
  );
}

async function Account() {
  const user = await requireUser();
  const email = user.email ?? "Signed in";

  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-full bg-accent/20 text-xs font-semibold text-accent-bright uppercase"
      >
        {email[0]}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm text-muted" title={email}>
        {email}
      </span>
      <form action={signOut}>
        <button
          type="submit"
          aria-label="Sign out"
          title="Sign out"
          className="grid size-11 place-items-center rounded-lg text-muted transition-colors hover:bg-panel-2 hover:text-ink md:size-9"
        >
          <LogOutIcon className="size-[18px]" />
        </button>
      </form>
    </div>
  );
}
