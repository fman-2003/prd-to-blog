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

// The agents in the order a run calls them.
export const AGENT_ORDER: AgentName[] = [
  "researcher",
  "writer",
  "fact_checker",
  "style_editor",
];

// One line on what each agent does, for the UI.
export const AGENT_ROLES: Record<AgentName, string> = {
  researcher: "Searches the web for context and sources.",
  writer: "Drafts the post from the PRD and the research.",
  fact_checker: "Checks every claim against the PRD and sources.",
  style_editor: "Tightens the wording without changing facts.",
};

// How many times the fact-checker can send a draft back to the writer.
export const MAX_REVISIONS = 2;

// In run_steps.live_text, a line starting with this begins a new part
// (thinking, output, a web search). The run page styles it as a heading.
export const LIVE_MARKER = "▸ ";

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
  live_text: string; // what it generated while working (thinking, output)
  duration_ms: number | null;
  input_tokens: number;
  output_tokens: number;
  started_at: string;
};

// A step as the agent graph (a client component) gets it: the output is
// replaced by its short summary lines. See toGraphSteps in step-summary.ts.
export type GraphStep = Omit<RunStep, "output"> & { summary: string[] };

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

// 42300 -> "42.3s", 151000 -> "2m 31s"
export function formatDuration(ms: number): string {
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}m ${total % 60}s`;
}
