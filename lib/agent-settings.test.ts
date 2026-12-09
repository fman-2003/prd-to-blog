import { describe, expect, it } from "vitest";
import { argsOf, fakeSupabase } from "@/test/fake-supabase";
import {
  DEFAULT_AGENT_SETTINGS,
  loadAgentSettings,
  mergeSettings,
  parseSettingsForm,
  SETTING_FIELDS,
} from "./agent-settings";

describe("mergeSettings", () => {
  it("uses the defaults when nothing is saved", () => {
    expect(mergeSettings([])).toEqual(DEFAULT_AGENT_SETTINGS);
  });

  it("puts saved rows over the defaults", () => {
    const settings = mergeSettings([
      { agent: "writer", model: "opus", effort: "medium" },
    ]);
    expect(settings.writer).toEqual({ model: "opus", effort: "medium" });
    expect(settings.researcher).toEqual(DEFAULT_AGENT_SETTINGS.researcher);
  });

  it("skips rows it doesn't understand", () => {
    const settings = mergeSettings([
      { agent: "style_editor", model: "opus", effort: "high" },
      { agent: "writer", model: "gpt", effort: "high" },
      { agent: "fact_checker", model: "sonnet", effort: "max" },
      null,
    ]);
    expect(settings).toEqual(DEFAULT_AGENT_SETTINGS);
  });

  it("does not change the defaults", () => {
    mergeSettings([{ agent: "writer", model: "opus", effort: "medium" }]);
    expect(DEFAULT_AGENT_SETTINGS.writer).toEqual({
      model: "sonnet",
      effort: "high",
    });
  });
});

describe("loadAgentSettings", () => {
  it("reads this user's rows over the defaults", async () => {
    const { db, calls } = fakeSupabase(() => ({
      data: [{ agent: "writer", model: "opus", effort: "medium" }],
    }));

    const settings = await loadAgentSettings(db, "user-1");

    expect(settings.writer).toEqual({ model: "opus", effort: "medium" });
    expect(settings.fact_checker).toEqual(DEFAULT_AGENT_SETTINGS.fact_checker);
    expect(calls[0].table).toBe("agent_settings");
    expect(argsOf(calls[0], "eq")).toEqual(["user_id", "user-1"]);
  });

  it("throws on a database error instead of quietly using the defaults", async () => {
    const { db } = fakeSupabase(() => ({ error: { message: "denied" } }));
    await expect(loadAgentSettings(db, "user-1")).rejects.toThrow(
      "Could not load agent settings: denied",
    );
  });
});

describe("parseSettingsForm", () => {
  const filled = {
    "researcher.model": "opus",
    "researcher.effort": "medium",
    "writer.model": "sonnet",
    "writer.effort": "high",
    "fact_checker.model": "opus",
    "fact_checker.effort": "high",
  };

  it("has one field per agent and choice", () => {
    expect([...SETTING_FIELDS].sort()).toEqual(Object.keys(filled).sort());
  });

  it("reads a complete form", () => {
    const parsed = parseSettingsForm(filled);
    expect(parsed.success && parsed.data.researcher).toEqual({
      model: "opus",
      effort: "medium",
    });
  });

  it("rejects a missing choice", () => {
    expect(parseSettingsForm({ ...filled, "writer.effort": "" }).success).toBe(
      false,
    );
  });

  it("rejects a value that is not on the list", () => {
    expect(
      parseSettingsForm({ ...filled, "writer.effort": "max" }).success,
    ).toBe(false);
    expect(
      parseSettingsForm({ ...filled, "writer.model": "claude-opus-5-5" })
        .success,
    ).toBe(false);
  });
});
