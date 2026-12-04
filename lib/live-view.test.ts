import { describe, expect, it } from "vitest";
import { currentPhase, liveLines } from "./live-view";

const sample =
  '▸ Thinking\nPlan the post.\n\n▸ Searching the web: offline sync\n\n▸ Output\n{"title":"Hi","markdown":"# Hi\\nBody \\"quoted\\""}';

describe("liveLines", () => {
  it("marks headings, thinking and output lines", () => {
    const lines = liveLines(sample).filter((line) => line.text !== "");
    expect(lines.map((line) => line.kind)).toEqual([
      "heading",
      "thinking",
      "heading",
      "heading",
      "output",
      "output",
    ]);
  });

  it("turns escaped JSON newlines and quotes into real ones", () => {
    const text = liveLines(sample).map((line) => line.text).join("\n");
    expect(text).toContain('Body "quoted"');
    expect(text).toContain("# Hi\nBody");
  });
});

describe("currentPhase", () => {
  it("returns the newest heading", () => {
    expect(currentPhase(sample)).toBe("Output");
    expect(currentPhase("")).toBeNull();
  });
});
