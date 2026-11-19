import type { FactCheck, Research } from "@/lib/ai/schemas";
import type { AgentName, RunStep } from "@/lib/runs";

// Shared by the browser and the server: no server-only imports here.

export type Claim = FactCheck["claims"][number];
export type Verdict = Claim["verdict"];

// The output of the last successful attempt of an agent, if any.
export function latestOutput(steps: RunStep[], agent: AgentName) {
  const step = steps.findLast(
    (s) => s.agent === agent && s.status === "completed",
  );
  return step ? { output: step.output, attempt: step.attempt } : null;
}

export function latestFactCheck(steps: RunStep[]) {
  const latest = latestOutput(steps, "fact_checker");
  return latest
    ? { factCheck: latest.output as FactCheck, attempt: latest.attempt }
    : null;
}

export function latestResearch(steps: RunStep[]): Research | null {
  return (latestOutput(steps, "researcher")?.output as Research) ?? null;
}

const VERDICT_ORDER: Record<Verdict, number> = {
  contradicted: 0,
  unsupported: 1,
  supported: 2,
};

// Problems first, so the claims that need a human look are at the top.
export function orderClaims(claims: Claim[]): Claim[] {
  return [...claims].sort(
    (a, b) => VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict],
  );
}

export function countVerdicts(claims: Claim[]): Record<Verdict, number> {
  const counts: Record<Verdict, number> = {
    supported: 0,
    unsupported: 0,
    contradicted: 0,
  };
  for (const claim of claims) counts[claim.verdict]++;
  return counts;
}
