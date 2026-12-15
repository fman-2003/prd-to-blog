"use server";

import { refresh } from "next/cache";
import { parseSettingsForm } from "@/lib/agent-settings";
import { requireUser } from "@/lib/auth";
import { readFields, type FormState } from "@/lib/forms";
import { CONFIGURABLE_AGENTS, SETTING_FIELDS } from "@/lib/settings-form";
import { createClient } from "@/lib/supabase/server";

export async function saveAgentSettings(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  // Server Actions are public endpoints: check the user here, not only in the proxy.
  const user = await requireUser();

  const values = readFields(formData, SETTING_FIELDS);
  const parsed = parseSettingsForm(values);
  if (!parsed.success) {
    return { error: "Pick a quality and an effort for every agent.", values };
  }

  // Runs as the user, so RLS only lets them write their own rows. Upsert:
  // insert each agent's row, or update it if it already exists.
  const supabase = await createClient();
  const { error } = await supabase.from("agent_settings").upsert(
    CONFIGURABLE_AGENTS.map((agent) => ({
      user_id: user.id,
      agent,
      ...parsed.data[agent],
    })),
    { onConflict: "user_id,agent" },
  );
  if (error) {
    console.error("saveAgentSettings failed", error);
    return { error: "Could not save your settings. Please try again.", values };
  }

  // Drops the browser's cached copy of the pages, so going back to this page
  // shows the saved settings.
  refresh();
  // The values are sent back because React resets the form after the action.
  return { message: "Saved. Your next run uses these settings.", values };
}
