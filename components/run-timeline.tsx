import { AGENT_LABELS, type RunStep } from "@/lib/runs";
import { StatusBadge } from "./status-badge";
import { StepOutput } from "./step-output";

// One row per agent attempt, in order. Click a row to see what it produced.
export function RunTimeline({ steps }: { steps: RunStep[] }) {
  if (steps.length === 0) {
    return <p className="text-sm text-zinc-500">Waiting for the agents to start...</p>;
  }

  return (
    <ol className="space-y-2">
      {steps.map((step) => (
        <li
          key={step.id}
          className="rounded-md border border-zinc-200 dark:border-zinc-800"
        >
          <details>
            <summary className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
              <span className="text-sm font-medium">
                {AGENT_LABELS[step.agent]}
                {step.attempt > 1 && (
                  <span className="text-zinc-500"> (attempt {step.attempt})</span>
                )}
              </span>
              <span className="flex items-center gap-3 text-xs text-zinc-500">
                {step.duration_ms !== null && (
                  <span>{(step.duration_ms / 1000).toFixed(1)}s</span>
                )}
                {step.status !== "running" && (
                  <span>
                    {(step.input_tokens + step.output_tokens).toLocaleString("en-US")}{" "}
                    tokens
                  </span>
                )}
                <StatusBadge status={step.status} />
              </span>
            </summary>
            <div className="border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
              <StepOutput step={step} />
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}
