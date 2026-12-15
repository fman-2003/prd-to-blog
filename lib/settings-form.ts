import type { AgentName } from "@/lib/runs";

// What the Agents page form shows and sends. The browser loads this file, so
// it must never name a real model: users see "Good" and "Better", and the
// server turns those into models (lib/agent-settings.ts).

export const QUALITY_CHOICES = ["good", "better"] as const;
export const EFFORT_CHOICES = ["medium", "high"] as const;

export type Quality = (typeof QUALITY_CHOICES)[number];
export type Effort = (typeof EFFORT_CHOICES)[number];

export const QUALITY_LABELS: Record<Quality, string> = {
  good: "Good",
  better: "Better",
};
export const EFFORT_LABELS: Record<Effort, string> = {
  medium: "Medium",
  high: "High",
};

// The agents a user can change. The style editor is not one of them.
export const CONFIGURABLE_AGENTS = [
  "researcher",
  "writer",
  "fact_checker",
] as const satisfies readonly AgentName[];

export type ConfigurableAgent = (typeof CONFIGURABLE_AGENTS)[number];

// One agent's setting as the form sees it. The style editor's effort is
// "low", which is not a choice, so effort is any text here.
export type FormSetting = { model: Quality; effort: string };
export type FormSettings = Record<ConfigurableAgent, FormSetting>;

// Form field name for one choice, e.g. "writer.effort".
export function fieldName(
  agent: ConfigurableAgent,
  key: keyof FormSetting,
): string {
  return `${agent}.${key}`;
}

export const SETTING_FIELDS = CONFIGURABLE_AGENTS.flatMap((agent) => [
  fieldName(agent, "model"),
  fieldName(agent, "effort"),
]);
