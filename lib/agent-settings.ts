import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { ModelChoice } from "@/lib/ai/models";

// Which model and effort each agent uses. Users pick these on the Agents page.
// Shared by the browser and the server: no server-only imports here.

export const MODEL_CHOICES = ["opus", "sonnet"] as const satisfies readonly ModelChoice[];
export const EFFORT_CHOICES = ["medium", "high"] as const;

export const MODEL_LABELS: Record<ModelChoice, string> = {
  opus: "Opus",
  sonnet: "Sonnet",
};
export const EFFORT_LABELS: Record<(typeof EFFORT_CHOICES)[number], string> = {
  medium: "Medium",
  high: "High",
};

export const AgentSettingSchema = z.object({
  model: z.enum(MODEL_CHOICES),
  effort: z.enum(EFFORT_CHOICES),
});

// The agents a user can change. The style editor is not one of them.
export const AgentSettingsSchema = z.object({
  researcher: AgentSettingSchema,
  writer: AgentSettingSchema,
  fact_checker: AgentSettingSchema,
});

export type AgentSetting = z.infer<typeof AgentSettingSchema>;
export type AgentSettings = z.infer<typeof AgentSettingsSchema>;
export type ConfigurableAgent = keyof AgentSettings;

export const CONFIGURABLE_AGENTS = AgentSettingsSchema.keyof().options;

// Used until a user saves their own choice.
// - Researcher and writer on Sonnet at high effort: on medium the researcher
//   cited many low-quality blogs and the first draft needed 2 revisions.
// - Fact-checker on Opus: it is the accuracy gate.
export const DEFAULT_AGENT_SETTINGS: AgentSettings = {
  researcher: { model: "sonnet", effort: "high" },
  writer: { model: "sonnet", effort: "high" },
  fact_checker: { model: "opus", effort: "high" },
};

// The style editor only tightens wording, so the cheapest setting is enough.
export const STYLE_EDITOR_SETTING = { model: "sonnet", effort: "low" } as const;

// Form field name for one choice, e.g. "writer.effort".
export function fieldName(
  agent: ConfigurableAgent,
  key: keyof AgentSetting,
): string {
  return `${agent}.${key}`;
}

export const SETTING_FIELDS = CONFIGURABLE_AGENTS.flatMap((agent) => [
  fieldName(agent, "model"),
  fieldName(agent, "effort"),
]);

// Turns the form fields back into settings. Fails if any choice is missing
// or not one of the allowed values.
export function parseSettingsForm(fields: Record<string, string>) {
  return AgentSettingsSchema.safeParse(
    Object.fromEntries(
      CONFIGURABLE_AGENTS.map((agent) => [
        agent,
        {
          model: fields[fieldName(agent, "model")],
          effort: fields[fieldName(agent, "effort")],
        },
      ]),
    ),
  );
}

const RowSchema = AgentSettingSchema.extend({
  agent: AgentSettingsSchema.keyof(),
});

// Puts saved rows over the defaults. A row that doesn't parse is skipped, so
// the result always has a valid setting for every agent.
export function mergeSettings(rows: unknown[]): AgentSettings {
  const settings = { ...DEFAULT_AGENT_SETTINGS };
  for (const row of rows) {
    const parsed = RowSchema.safeParse(row);
    if (!parsed.success) continue;
    const { agent, ...setting } = parsed.data;
    settings[agent] = setting;
  }
  return settings;
}

// Works with the user's client (the page; RLS applies) and the secret-key
// client (the pipeline). Throws on a database error instead of quietly using
// the defaults, so a run never uses settings the user didn't pick.
export async function loadAgentSettings(
  db: SupabaseClient,
  userId: string,
): Promise<AgentSettings> {
  const { data, error } = await db
    .from("agent_settings")
    .select("agent, model, effort")
    .eq("user_id", userId);
  if (error) throw new Error(`Could not load agent settings: ${error.message}`);
  return mergeSettings(data ?? []);
}
