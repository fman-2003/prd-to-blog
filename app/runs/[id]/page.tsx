import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticleView } from "@/components/article-view";
import { ClaimsTable } from "@/components/claims-table";
import { LiveRefresh } from "@/components/live-refresh";
import { RunTimeline } from "@/components/run-timeline";
import { StatusBadge } from "@/components/status-badge";
import { latestFactCheck, latestResearch } from "@/lib/claims";
import { getRun } from "@/lib/run-queries";
import { AGENT_LABELS, formatDate, isActive } from "@/lib/runs";

export const metadata: Metadata = { title: "Run" };

// Not async: the page shell is static, and the run streams in behind Suspense.
export default function RunPage({ params }: PageProps<"/runs/[id]">) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-6 py-12">
      <Link href="/" className="text-sm text-zinc-500 underline">
        Back to dashboard
      </Link>
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading run...</p>}>
        <RunDetails params={params} />
      </Suspense>
    </main>
  );
}

async function RunDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getRun(id);
  if (!result) notFound();
  const { run, steps } = result;
  const active = isActive(run.status);
  const checked = latestFactCheck(steps);

  return (
    <>
      {active && <LiveRefresh runId={run.id} />}

      <header className="space-y-2">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">{run.prd_title}</h1>
          <StatusBadge status={run.status} />
        </div>
        <p className="text-sm text-zinc-500">
          Started {formatDate(run.created_at)}
          {run.current_stage && ` · now: ${AGENT_LABELS[run.current_stage]}`}
          {run.revision_count > 0 &&
            ` · ${run.revision_count} revision${run.revision_count > 1 ? "s" : ""}`}
          {!active &&
            ` · ${(run.total_input_tokens + run.total_output_tokens).toLocaleString("en-US")} tokens`}
        </p>
      </header>

      {run.status === "failed" && (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          This run failed: {run.error ?? "unknown error"}
        </p>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Stages</h2>
        <RunTimeline steps={steps} />
      </section>

      {run.final_article && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Article</h2>
          <ArticleView article={run.final_article} />
        </section>
      )}

      {checked && (
        <section id="claims" className="scroll-mt-6 space-y-3">
          <h2 className="text-lg font-semibold">Fact check</h2>
          <ClaimsTable
            factCheck={checked.factCheck}
            attempt={checked.attempt}
            sources={latestResearch(steps)?.sources ?? []}
          />
        </section>
      )}
    </>
  );
}
