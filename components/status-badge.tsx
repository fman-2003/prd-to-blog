import type { ReactNode } from "react";
import type { Verdict } from "@/lib/claims";
import type { RunStatus, StepStatus } from "@/lib/runs";

type Tone = "neutral" | "info" | "success" | "warning" | "danger";

const TONES: Record<Tone, string> = {
  neutral: "bg-white/5 text-muted ring-white/10",
  info: "bg-accent/15 text-accent-bright ring-accent/30",
  success: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/25",
  warning: "bg-amber-400/10 text-amber-300 ring-amber-400/25",
  danger: "bg-red-400/10 text-red-300 ring-red-400/25",
};

const DOT_TONES: Record<Tone, string> = {
  neutral: "bg-muted",
  info: "bg-glow",
  success: "bg-emerald-400",
  warning: "bg-amber-300",
  danger: "bg-red-400",
};

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${TONES[tone]}`}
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

// Background, text and ring colours for a status, for anything badge-like.
export function statusToneClass(status: RunStatus | StepStatus) {
  return TONES[STATUS_TONES[status]];
}

// A coloured dot. A running one sends out a ring (motion-safe: not when the
// OS asks for less motion).
export function StatusDot({ status }: { status: RunStatus | StepStatus }) {
  const tone = STATUS_TONES[status];
  return (
    <span aria-hidden="true" className="relative flex size-2 shrink-0">
      {status === "running" && (
        <span
          className={`absolute inset-0 rounded-full opacity-75 motion-safe:animate-ping ${DOT_TONES[tone]}`}
        />
      )}
      <span className={`relative size-2 rounded-full ${DOT_TONES[tone]}`} />
    </span>
  );
}

export function StatusBadge({ status }: { status: RunStatus | StepStatus }) {
  return (
    <Badge tone={STATUS_TONES[status]}>
      <StatusDot status={status} />
      {status}
    </Badge>
  );
}

const VERDICT_TONES: Record<Verdict, Tone> = {
  supported: "success",
  unsupported: "warning",
  contradicted: "danger",
};

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <Badge tone={VERDICT_TONES[verdict]}>{verdict}</Badge>;
}
