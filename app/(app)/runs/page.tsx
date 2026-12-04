import type { Metadata } from "next";
import { RunList } from "@/components/run-list";
import { PageTransition, SuspenseReveal } from "@/components/transitions";
import { LoadingText, PageHeader } from "@/components/ui";
import { getRecentRuns } from "@/lib/run-queries";

export const metadata: Metadata = { title: "Runs" };

// The heading is static and loads instantly; the list streams in.
export default function RunsPage() {
  return (
    <PageTransition>
      <div className="space-y-8">
        <PageHeader
          title="Runs"
          description="Your last 20 runs, newest first."
        />
        <SuspenseReveal
          fallback={<LoadingText>Loading runs…</LoadingText>}
        >
          <Runs />
        </SuspenseReveal>
      </div>
    </PageTransition>
  );
}

// Errors are not caught here: they go to app/error.tsx. (Catching them would
// also swallow the signal Next.js uses while prerendering the static shell.)
async function Runs() {
  return <RunList runs={await getRecentRuns()} />;
}
