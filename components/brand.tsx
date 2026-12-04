import Link from "next/link";
import { NAV_LATERAL } from "./transitions";

// The app's mark: three linked nodes, like the agents in a run.
export function BrandMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={className}>
      <rect width="28" height="28" rx="8" fill="#1f6bff" />
      <path
        d="M8.5 9.5h11M8.5 9.5L14 19M19.5 9.5L14 19"
        stroke="#fff"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      <circle cx="8.5" cy="9.5" r="2.5" fill="#fff" />
      <circle cx="19.5" cy="9.5" r="2.5" fill="#fff" />
      <circle cx="14" cy="19" r="2.5" fill="#67d4ff" />
    </svg>
  );
}

export function Brand() {
  return (
    <Link
      href="/"
      transitionTypes={NAV_LATERAL}
      className="flex items-center gap-2.5 rounded-lg font-semibold tracking-tight text-ink"
    >
      <BrandMark />
      <span>
        PRD <span className="text-muted">to</span> Blog
      </span>
    </Link>
  );
}
