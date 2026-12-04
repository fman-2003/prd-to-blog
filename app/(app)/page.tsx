import { AgentIcon } from "@/components/icons";
import { PrdForm } from "@/components/prd-form";
import { PageTransition } from "@/components/transitions";
import { cardClass, PageHeader } from "@/components/ui";
import {
  AGENT_LABELS,
  AGENT_ORDER,
  AGENT_ROLES,
  DAILY_RUN_LIMIT,
  MAX_REVISIONS,
} from "@/lib/runs";

// The createRun Server Action runs on this page, and after() keeps running the
// agents only until this limit. 300s is the maximum on Vercel's Hobby plan.
export const maxDuration = 300;

export default function NewRunPage() {
  return (
    <PageTransition>
      <div className="space-y-8">
        <PageHeader
          title="New run"
          description="Paste a PRD. Four AI agents turn it into a fact-checked blog post."
        />
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <PrdForm />
          <HowItWorks />
        </div>
      </div>
    </PageTransition>
  );
}

function HowItWorks() {
  return (
    <aside aria-labelledby="how-title" className={`${cardClass} p-5`}>
      <h2 id="how-title" className="text-sm font-semibold">
        How a run works
      </h2>

      <div className="relative mt-5">
        {/* The line that links the agents, with a light running down it. */}
        <span
          aria-hidden="true"
          className="absolute top-4 bottom-4 left-[15px] w-px bg-line"
        >
          <span className="flow-y absolute inset-0" />
        </span>
        <ol className="relative space-y-5">
          {AGENT_ORDER.map((agent) => (
            <li key={agent} className="flex gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-panel-2 text-accent-bright">
                <AgentIcon agent={agent} className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium">{AGENT_LABELS[agent]}</p>
                <p className="text-sm text-muted">{AGENT_ROLES[agent]}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <p className="mt-5 rounded-lg bg-accent/10 px-3 py-2.5 text-xs leading-relaxed text-accent-bright ring-1 ring-accent/20 ring-inset">
        If the fact-checker finds a problem, the draft goes back to the writer,
        up to {MAX_REVISIONS} times.
      </p>
      <p className="mt-3 text-xs text-muted">
        Limit: {DAILY_RUN_LIMIT} runs per 24 hours.
      </p>
    </aside>
  );
}
