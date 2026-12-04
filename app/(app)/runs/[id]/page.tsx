import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AgentGraph } from "@/components/agent-graph";
import { ArticleView } from "@/components/article-view";
import { ClaimsTable } from "@/components/claims-table";
import { AlertIcon, ArrowLeftIcon } from "@/components/icons";
import { NumberTicker } from "@/components/number-ticker";
import { RunTimeline } from "@/components/run-timeline";
import { StatusBadge, StatusDot } from "@/components/status-badge";
import {
  NAV_BACK,
  NAV_LATERAL,
  PageTransition,
  SuspenseReveal,
} from "@/components/transitions";
import { LoadingText, PageHeader, Section, Stat } from "@/components/ui";
import { latestFactCheck, latestResearch } from "@/lib/claims";
import { getRun } from "@/lib/run-queries";
import {
  AGENT_LABELS,
  formatDate,
  isActive,
  MAX_REVISIONS,
  type RunDetail,
  type RunStep,
} from "@/lib/runs";
import { toGraphSteps } from "@/lib/step-summary";

export const metadata: Metadata = { title: "Run" };

// Not async: the page shell is static, and the run streams in behind Suspense.
export default function RunPage({ params }: PageProps<"/runs/[id]">) {
  return (
    <PageTransition>
      <div className="space-y-8">
        <Link
          href="/runs"
          transitionTypes={NAV_BACK}
          className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
        >
          <ArrowLeftIcon className="size-4" />
          All runs
        </Link>
        <SuspenseReveal
          fallback={<LoadingText>Loading run…</LoadingText>}
        >
          <RunDetails params={params} />
        </SuspenseReveal>
      </div>
    </PageTransition>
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
      <PageHeader
        title={run.prd_title}
        description={
          <>
            Started{" "}
            <time dateTime={run.created_at}>{formatDate(run.created_at)}</time>
          </>
        }
      >
        <StatusBadge status={run.status} />
      </PageHeader>

      <RunStats run={run} steps={steps} />

      {run.status === "failed" && (
        <div
          role="alert"
          className="flex gap-3 rounded-xl border border-red-400/25 bg-red-400/5 p-4 text-sm text-red-200"
        >
          <AlertIcon className="size-5 shrink-0 text-red-300" />
          <p>
            This run failed: {run.error ?? "unknown error"}{" "}
            <Link
              href="/"
              transitionTypes={NAV_LATERAL}
              className="text-red-300 underline underline-offset-2"
            >
              Start a new run
            </Link>{" "}
            to try again.
          </p>
        </div>
      )}

      <Section
        id="agents"
        title="Agents"
        actions={
          active && (
            <span className="inline-flex items-center gap-2 text-xs font-medium text-accent-bright">
              <StatusDot status="running" />
              <span className="shimmer-text">Live</span>
            </span>
          )
        }
      >
        {/* A client component: it gets slimmed steps, not the full outputs. */}
        <AgentGraph
          runId={run.id}
          steps={toGraphSteps(steps)}
          runStatus={run.status}
        />
      </Section>

      {run.final_article && <ArticleView article={run.final_article} />}

      {checked && (
        <Section id="claims" title="Fact check">
          <ClaimsTable
            factCheck={checked.factCheck}
            attempt={checked.attempt}
            sources={latestResearch(steps)?.sources ?? []}
          />
        </Section>
      )}

      <Section id="activity" title="Activity">
        <RunTimeline steps={steps} />
      </Section>
    </>
  );
}

// Summed from the steps, so the numbers also move while the run is live
// (the tickers roll to each new value).
function RunStats({ run, steps }: { run: RunDetail; steps: RunStep[] }) {
  const tokens = steps.reduce(
    (sum, step) => sum + step.input_tokens + step.output_tokens,
    0,
  );
  const agentTime = steps.reduce((sum, step) => sum + (step.duration_ms ?? 0), 0);
  const writes = steps.filter((step) => step.agent === "writer").length;
  const revisions = Math.max(0, writes - 1);

  const stage = run.current_stage
    ? AGENT_LABELS[run.current_stage]
    : run.status === "queued"
      ? "Queued"
      : run.status === "failed"
        ? "Stopped"
        : "Finished";

  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Stat label="Stage" value={stage} />
      <Stat label="Revisions" value={`${revisions} of ${MAX_REVISIONS}`} />
      <Stat label="Tokens" value={<NumberTicker value={tokens} />} />
      <Stat
        label="Agent time"
        value={<NumberTicker value={agentTime} format="duration" />}
      />
    </dl>
  );
}
