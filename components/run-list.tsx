import Link from "next/link";
import { formatDate, type RunSummary } from "@/lib/runs";
import { EmptyState } from "./empty-state";
import {
  ChevronRightIcon,
  PenIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "./icons";
import { StatusBadge } from "./status-badge";
import { NAV_FORWARD, NAV_LATERAL } from "./transitions";
import { buttonClass, cardClass } from "./ui";

export function RunList({ runs }: { runs: RunSummary[] }) {
  if (runs.length === 0) {
    // The tiles are the agents a run uses: researcher, writer, fact-checker.
    return (
      <EmptyState
        title="No runs yet"
        description="Paste a PRD and the agents will turn it into a blog post."
        icons={[SearchIcon, PenIcon, ShieldCheckIcon]}
      >
        <Link href="/" transitionTypes={NAV_LATERAL} className={buttonClass}>
          Start a run
        </Link>
      </EmptyState>
    );
  }

  // The spotlight lights the whole list, so it is not clipped with
  // overflow-hidden: the first and last rows round their own corners instead.
  // The row hover is see-through, so the light shows under it.
  return (
    <ul className={`${cardClass} spotlight divide-y divide-line`}>
      {runs.map((run, index) => (
        <li key={run.id}>
          <Link
            href={`/runs/${run.id}`}
            transitionTypes={NAV_FORWARD}
            className={`group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-white/3 ${index === 0 ? "rounded-t-xl" : ""} ${index === runs.length - 1 ? "rounded-b-xl" : ""}`}
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{run.prd_title}</p>
              <p className="text-xs text-muted">
                <time dateTime={run.created_at}>
                  {formatDate(run.created_at)}
                </time>
              </p>
            </div>
            <StatusBadge status={run.status} />
            <ChevronRightIcon className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
