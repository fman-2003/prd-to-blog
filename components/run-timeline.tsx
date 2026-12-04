import type { CSSProperties } from "react";
import { AGENT_LABELS, formatDuration, type RunStep } from "@/lib/runs";
import { AgentIcon, ChevronRightIcon } from "./icons";
import { StatusBadge, statusToneClass } from "./status-badge";
import { StepOutput } from "./step-output";
import { cardClass } from "./ui";

// One row per agent attempt, in order, on a rail that draws itself down
// (idea from "Timeline" by kuratlielia on 21st.dev, rewritten as CSS in
// app/globals.css). Open a row to see what it produced.
export function RunTimeline({ steps }: { steps: RunStep[] }) {
  if (steps.length === 0) {
    return (
      <p className="text-sm text-muted">Waiting for the agents to start…</p>
    );
  }

  return (
    <ol>
      {steps.map((step, index) => {
        const next = steps[index + 1];
        return (
          <li
            key={step.id}
            // --i staggers the entrance: each row starts a little later.
            style={{ "--i": index } as CSSProperties}
            className="timeline-row flex gap-3 pb-2 last:pb-0"
          >
            {/* The rail: this step's node, then the line down to the next. */}
            <div
              aria-hidden="true"
              className="flex w-8 shrink-0 flex-col items-center pt-3"
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset ${statusToneClass(step.status)}`}
              >
                <AgentIcon agent={step.agent} className="size-4" />
              </span>
              {next && (
                // -mb-4 stretches the line down to just above the next node.
                <span className="timeline-line relative mt-1 -mb-4 w-px flex-1 bg-line-strong">
                  {next.status === "running" && (
                    <span className="absolute inset-0 flow-live-y" />
                  )}
                </span>
              )}
            </div>

            <div className={`${cardClass} spotlight min-w-0 flex-1`}>
              <details className="group">
                {/* list-none and the webkit rule hide the default triangle. */}
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 transition-colors hover:bg-white/3 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {AGENT_LABELS[step.agent]}
                    {step.attempt > 1 && (
                      <span className="font-normal text-muted">
                        {" "}
                        · attempt {step.attempt}
                      </span>
                    )}
                  </span>
                  <span className="hidden items-center gap-3 text-xs text-muted tabular-nums sm:flex">
                    {step.duration_ms !== null && (
                      <span>{formatDuration(step.duration_ms)}</span>
                    )}
                    {step.status !== "running" && (
                      <span>
                        {(
                          step.input_tokens + step.output_tokens
                        ).toLocaleString("en-US")}{" "}
                        tokens
                      </span>
                    )}
                  </span>
                  <StatusBadge status={step.status} />
                  <ChevronRightIcon className="size-4 shrink-0 text-muted transition-transform group-open:rotate-90" />
                </summary>
                <div className="border-t border-line px-4 py-4">
                  <StepOutput step={step} />
                </div>
              </details>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
