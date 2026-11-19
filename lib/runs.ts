import { z } from "zod";
import type { Draft, Source } from "@/lib/ai/schemas";

// Shared by the browser and the server: no server-only imports here.

// Each run costs money, so cap how many a user can start per 24 hours.
export const DAILY_RUN_LIMIT = 10;
// A run with no progress for this long is treated as dead (for example the
// server restarted mid-run) and marked failed.
export const STUCK_AFTER_MINUTES = 15;

export const PRD_MIN_CHARS = 50;
export const PRD_MAX_CHARS = 50000;
export const TITLE_MAX_CHARS = 200;

export const NewRunSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Add a title.")
    .max(TITLE_MAX_CHARS, `Keep the title under ${TITLE_MAX_CHARS} characters.`),
  prdText: z
    .string()
    .trim()
    .min(PRD_MIN_CHARS, "The PRD looks too short. Paste the full document.")
    .max(
      PRD_MAX_CHARS,
      `The PRD must be under ${PRD_MAX_CHARS.toLocaleString("en-US")} characters.`,
    ),
});

export const RunIdSchema = z.uuid();

export type RunStatus = "queued" | "running" | "completed" | "failed";
export type StepStatus = "running" | "completed" | "failed";
export type AgentName = "researcher" | "writer" | "fact_checker" | "style_editor";

export const AGENT_LABELS: Record<AgentName, string> = {
  researcher: "Researcher",
  writer: "Writer",
  fact_checker: "Fact-checker",
  style_editor: "Style editor",
};

export type FinalArticle = Draft & {
  sources: Source[];
  unresolvedClaims: string[]; // fact-check problems left after the last attempt
};

export type RunSummary = {
  id: string;
  prd_title: string;
  status: RunStatus;
  created_at: string;
};

export type RunDetail = RunSummary & {
  current_stage: AgentName | null;
  revision_count: number;
  final_article: FinalArticle | null;
  error: string | null;
  total_input_tokens: number;
  total_output_tokens: number;
};

export type RunStep = {
  id: string;
  agent: AgentName;
  attempt: number;
  status: StepStatus;
  output: unknown; // the agent's result, or { error } if it failed
  duration_ms: number | null;
  input_tokens: number;
  output_tokens: number;
  started_at: string;
};

export function isActive(status: RunStatus): boolean {
  return status === "queued" || status === "running";
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export function formatDate(iso: string): string {
  return `${dateFormat.format(new Date(iso))} UTC`;
}
