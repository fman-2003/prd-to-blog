import type { FactCheck, Source } from "@/lib/ai/schemas";
import { countVerdicts, orderClaims } from "@/lib/claims";
import { VerdictBadge } from "./status-badge";

// Every claim from the last fact check, problems first.
export function ClaimsTable({
  factCheck,
  attempt,
  sources,
}: {
  factCheck: FactCheck;
  attempt: number;
  sources: Source[];
}) {
  const sourcesById = new Map(sources.map((source) => [source.id, source]));
  const counts = countVerdicts(factCheck.claims);
  const claims = orderClaims(factCheck.claims);

  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-500">
        {factCheck.passed ? "Passed" : "Not passed"} on attempt {attempt}:{" "}
        {counts.supported} supported, {counts.unsupported} unsupported,{" "}
        {counts.contradicted} contradicted.
      </p>

      <div className="overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Claims found in the draft and whether the PRD or research supports
            them
          </caption>
          <thead className="bg-zinc-50 text-xs uppercase text-zinc-500 dark:bg-zinc-900">
            <tr>
              <th scope="col" className="px-3 py-2">Verdict</th>
              <th scope="col" className="px-3 py-2">Claim</th>
              <th scope="col" className="px-3 py-2">Evidence</th>
              <th scope="col" className="px-3 py-2">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {claims.map((claim, index) => {
              const source = claim.sourceId
                ? sourcesById.get(claim.sourceId)
                : undefined;
              const flagged = claim.verdict !== "supported";
              return (
                <tr
                  key={index}
                  className={
                    flagged ? "bg-amber-50/60 dark:bg-amber-950/30" : undefined
                  }
                >
                  <td className="px-3 py-2 align-top">
                    <VerdictBadge verdict={claim.verdict} />
                  </td>
                  <td className="px-3 py-2 align-top">{claim.claim}</td>
                  <td className="px-3 py-2 align-top text-zinc-600 dark:text-zinc-400">
                    {claim.evidence}
                  </td>
                  <td className="px-3 py-2 align-top whitespace-nowrap">
                    {source ? (
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        title={source.title}
                        className="underline"
                      >
                        [{source.id}]
                      </a>
                    ) : (
                      <span className="text-zinc-500">
                        {claim.sourceId ? `[${claim.sourceId}]?` : "PRD"}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
