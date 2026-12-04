import type { FactCheck, Source } from "@/lib/ai/schemas";
import { countVerdicts, orderClaims } from "@/lib/claims";
import { Badge, VerdictBadge } from "./status-badge";
import { cardClass } from "./ui";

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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge tone={factCheck.passed ? "success" : "warning"}>
          {factCheck.passed ? "Passed" : "Not passed"}
        </Badge>
        <span className="text-muted">on attempt {attempt}</span>
        <span aria-hidden="true" className="text-line-strong">
          |
        </span>
        <Badge tone="success">{counts.supported} supported</Badge>
        <Badge tone="warning">{counts.unsupported} unsupported</Badge>
        <Badge tone="danger">{counts.contradicted} contradicted</Badge>
      </div>

      <div className={`${cardClass} overflow-x-auto`}>
        <table className="w-full min-w-[640px] text-left text-sm">
          <caption className="sr-only">
            Claims found in the draft and whether the PRD or research supports
            them
          </caption>
          <thead className="border-b border-line text-xs tracking-wider text-muted uppercase">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Verdict</th>
              <th scope="col" className="px-4 py-3 font-medium">Claim</th>
              <th scope="col" className="px-4 py-3 font-medium">Evidence</th>
              <th scope="col" className="px-4 py-3 font-medium">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {claims.map((claim, index) => {
              const source = claim.sourceId
                ? sourcesById.get(claim.sourceId)
                : undefined;
              const flagged = claim.verdict !== "supported";
              return (
                <tr
                  key={index}
                  className={flagged ? "bg-amber-400/[0.04]" : undefined}
                >
                  <td className="px-4 py-3 align-top">
                    <VerdictBadge verdict={claim.verdict} />
                  </td>
                  <td className="px-4 py-3 align-top">{claim.claim}</td>
                  <td className="px-4 py-3 align-top text-muted">
                    {claim.evidence}
                  </td>
                  <td className="px-4 py-3 align-top whitespace-nowrap">
                    {source ? (
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        title={source.title}
                        className="text-accent-bright underline-offset-2 hover:underline"
                      >
                        [{source.id}]
                      </a>
                    ) : (
                      <span className="text-muted">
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
