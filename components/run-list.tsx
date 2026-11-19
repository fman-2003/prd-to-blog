import Link from "next/link";
import { formatDate, type RunSummary } from "@/lib/runs";
import { StatusBadge } from "./status-badge";

export function RunList({ runs }: { runs: RunSummary[] }) {
  if (runs.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        No runs yet. Submit a PRD to start one.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {runs.map((run) => (
        <li key={run.id}>
          <Link
            href={`/runs/${run.id}`}
            className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{run.prd_title}</p>
              <p className="text-xs text-zinc-500">
                <time dateTime={run.created_at}>
                  {formatDate(run.created_at)}
                </time>
              </p>
            </div>
            <StatusBadge status={run.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
