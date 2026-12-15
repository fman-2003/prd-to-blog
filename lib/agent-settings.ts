import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { ModelChoice } from "@/lib/ai/models";
import {
  CONFIGURABLE_AGENTS,
  EFFORT_CHOICES,
  fieldName,
  type ConfigurableAgent,
  type FormSetting,
  type FormSettings,
  type Quality,
} from "@/lib/settings-form";

// Which model and effort each agent uses. Users pick these on the Agents page.
// Server only in practice: the browser must not load this file, because it
// names the real models. The form uses lib/settings-form.ts instead.

export const MODEL_CHOICES = ["opus", "sonnet"] as const satisfies readonly ModelChoice[];

// What users see in place of each model.
const MODEL_QUALITY = {
  opus: "better",
  sonnet: "good",
} as const satisfies Record<ModelChoice, Quality>;

export const AgentSettingSchema = z.object({
  model: z.enum(MODEL_CHOICES),
  effort: z.enum(EFFORT_CHOICES),
});

// One entry per agent in CONFIGURABLE_AGENTS ("satisfies" fails the build if
// one is missing or extra).
export const AgentSettingsSchema = z.object({
  researcher: AgentSettingSchema,
  writer: AgentSettingSchema,
  fact_checker: AgentSettingSchema,
} satisfies Record<ConfigurableAgent, typeof AgentSettingSchema>);

export type AgentSetting = z.infer<typeof AgentSettingSchema>;
export type AgentSettings = z.infer<typeof AgentSettingsSchema>;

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

// A setting as the form shows it: "good" or "better" instead of the model.
export function toFormSetting(setting: {
  model: ModelChoice;
  effort: string;
}): FormSetting {
  return { model: MODEL_QUALITY[setting.model], effort: setting.effort };
}

export function toFormSettings(settings: AgentSettings): FormSettings {
  return {
    researcher: toFormSetting(settings.researcher),
    writer: toFormSetting(settings.writer),
    fact_checker: toFormSetting(settings.fact_checker),
  };
}

// The model a form value stands for. Anything else (including a real model
// name sent by hand) gives undefined, which the schema then rejects.
function modelFor(quality: string | undefined): ModelChoice | undefined {
  return MODEL_CHOICES.find((model) => MODEL_QUALITY[model] === quality);
}

// Turns the form fields back into settings. Fails if any choice is missing
// or not one of the allowed values.
export function parseSettingsForm(fields: Record<string, string>) {
  return AgentSettingsSchema.safeParse(
    Object.fromEntries(
      CONFIGURABLE_AGENTS.map((agent) => [
        agent,
        {
          model: modelFor(fields[fieldName(agent, "model")]),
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
