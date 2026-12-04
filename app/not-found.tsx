import Link from "next/link";
import { NAV_LATERAL } from "@/components/transitions";
import { CenteredPage, secondaryButtonClass } from "@/components/ui";

// Shown for unknown URLs and for runs that don't exist or belong to someone else
// (same message for both, so it doesn't reveal which run ids exist).
export default function NotFound() {
  return (
    <CenteredPage>
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
        <p className="text-sm text-muted">
          This page doesn&apos;t exist.
        </p>
      </div>
      <Link
        href="/"
        transitionTypes={NAV_LATERAL}
        className={secondaryButtonClass}
      >
        Back to dashboard
      </Link>
    </CenteredPage>
  );
}
