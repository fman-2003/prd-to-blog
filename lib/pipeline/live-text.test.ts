import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLUSH_MS, LIVE_TEXT_MAX, LiveText } from "./live-text";

// Fake timers let the test move the clock instead of waiting.
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("LiveText", () => {
  it("adds a heading when the agent switches between thinking and output", async () => {
    const saves: string[] = [];
    const live = new LiveText(async (text) => {
      saves.push(text);
    });

    live.thinking("Plan the ");
    live.thinking("post.");
    live.note("Searching the web: offline sync");
    live.output('{"title":');
    await live.close();

    expect(saves.at(-1)).toBe(
      '▸ Thinking\nPlan the post.\n\n▸ Searching the web: offline sync\n\n▸ Output\n{"title":',
    );
  });

  it("saves at most once per interval", async () => {
    const save = vi.fn(async () => {});
    const live = new LiveText(save);

    for (let i = 0; i < 50; i++) live.output("x");
    expect(save).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(FLUSH_MS);
    expect(save).toHaveBeenCalledTimes(1);

    await live.close(); // nothing new since the last save
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("keeps only the newest text", async () => {
    const saves: string[] = [];
    const live = new LiveText(async (text) => {
      saves.push(text);
    });

    live.output("a".repeat(LIVE_TEXT_MAX + 500));
    await live.close();

    expect(saves[0].length).toBeLessThanOrEqual(LIVE_TEXT_MAX);
  });

  it("never throws when a save fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const live = new LiveText(async () => {
      throw new Error("database down");
    });

    live.output("text");
    await expect(live.close()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
