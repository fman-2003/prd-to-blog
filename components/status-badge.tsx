import type { Verdict } from "@/lib/claims";
import type { RunStatus, StepStatus } from "@/lib/runs";

type Tone = "neutral" | "info" | "success" | "warning" | "danger";

const TONES: Record<Tone, string> = {
  neutral: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  info: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  success: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  warning: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
  danger: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
};

export function Badge({ tone, children }: { tone: Tone; children: string }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const STATUS_TONES: Record<RunStatus | StepStatus, Tone> = {
  queued: "neutral",
  running: "info",
  completed: "success",
  failed: "danger",
};

export function StatusBadge({ status }: { status: RunStatus | StepStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{status}</Badge>;
}

const VERDICT_TONES: Record<Verdict, Tone> = {
  supported: "success",
  unsupported: "warning",
  contradicted: "danger",
};

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <Badge tone={VERDICT_TONES[verdict]}>{verdict}</Badge>;
}
