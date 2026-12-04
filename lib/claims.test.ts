import { describe, expect, it } from "vitest";
import type { RunStep } from "@/lib/runs";
import { countVerdicts, latestFactCheck, orderClaims, type Claim } from "./claims";

const claim = (verdict: Claim["verdict"], text = verdict): Claim => ({
  claim: text,
  verdict,
  evidence: "",
  sourceId: null,
});

const step = (
  agent: RunStep["agent"],
  attempt: number,
  status: RunStep["status"],
  output: unknown,
): RunStep => ({
  id: `${agent}-${attempt}`,
  agent,
  attempt,
  status,
  output,
  live_text: "",
  duration_ms: 1,
  input_tokens: 0,
  output_tokens: 0,
  started_at: "",
});

describe("orderClaims", () => {
  it("puts contradicted, then unsupported, then supported", () => {
    const ordered = orderClaims([
      claim("supported"),
      claim("unsupported"),
      claim("contradicted"),
    ]);
    expect(ordered.map((c) => c.verdict)).toEqual([
      "contradicted",
      "unsupported",
      "supported",
    ]);
  });
});

describe("countVerdicts", () => {
  it("counts each verdict", () => {
    expect(
      countVerdicts([claim("supported"), claim("supported"), claim("unsupported")]),
    ).toEqual({ supported: 2, unsupported: 1, contradicted: 0 });
  });
});

describe("latestFactCheck", () => {
  it("returns the last completed attempt, skipping failed or running ones", () => {
    const steps = [
      step("fact_checker", 1, "completed", { passed: false }),
      step("writer", 2, "completed", {}),
      step("fact_checker", 2, "completed", { passed: true }),
      step("fact_checker", 3, "failed", { error: "x" }),
    ];
    expect(latestFactCheck(steps)).toEqual({
      factCheck: { passed: true },
      attempt: 2,
    });
  });

  it("returns null before the fact-checker has finished", () => {
    expect(latestFactCheck([step("fact_checker", 1, "running", null)])).toBeNull();
  });
});
