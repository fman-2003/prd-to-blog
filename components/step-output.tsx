import type { Draft, Edited, FactCheck, Research } from "@/lib/ai/schemas";
import type { RunStep } from "@/lib/runs";
import { wordCount } from "@/lib/step-summary";

// A short, readable summary of what each agent produced.
// Outputs are written by our own pipeline, but read defensively anyway.
export function StepOutput({ step }: { step: RunStep }) {
  const output = (step.output ?? {}) as Record<string, unknown>;

  if (step.status === "failed") {
    return (
      <p className="text-sm text-red-300">
        {String(output.error ?? "This step failed.")}
      </p>
    );
  }
  if (step.status === "running") {
    return <p className="text-sm text-muted">Working…</p>;
  }

  switch (step.agent) {
    case "researcher": {
      const research = output as Partial<Research>;
      return (
        <div className="space-y-2 text-sm">
          <p>{research.productSummary}</p>
          <ul className="list-disc space-y-1 pl-5 marker:text-muted">
            {research.keyFacts?.map((fact, index) => (
              <li key={index}>
                {fact.fact}{" "}
                <span className="text-muted">
                  {fact.sourceIds.map((id) => `[${id}]`).join("")}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted">
            {research.sources?.length ?? 0} sources found
          </p>
        </div>
      );
    }
    case "writer": {
      const draft = output as Partial<Draft>;
      const words = wordCount(draft.markdown);
      return (
        <p className="text-sm">
          Draft &ldquo;{draft.title}&rdquo;, {words} words.
        </p>
      );
    }
    case "fact_checker": {
      const check = output as Partial<FactCheck>;
      return (
        <div className="space-y-2 text-sm">
          <p>
            {check.passed ? "Passed" : "Failed"}: {check.claims?.length ?? 0}{" "}
            claims checked.
          </p>
          {check.problems && check.problems.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 marker:text-muted text-amber-300">
              {check.problems.map((problem, index) => (
                <li key={index}>{problem}</li>
              ))}
            </ul>
          )}
        </div>
      );
    }
    case "style_editor": {
      const edited = output as Partial<Edited>;
      return (
        <ul className="list-disc space-y-1 pl-5 marker:text-muted text-sm">
          {edited.changes?.map((change, index) => (
            <li key={index}>{change}</li>
          ))}
        </ul>
      );
    }
  }
}
