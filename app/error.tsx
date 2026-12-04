"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import { buttonClass, CenteredPage } from "@/components/ui";

// Shown when a page throws. In production Next.js hides server error details,
// so we show a plain message and log the error.
export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <CenteredPage>
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold tracking-tight">
          Something went wrong
        </h1>
        <p className="text-sm text-muted">
          We could not load this page. Please try again.
        </p>
      </div>
      <button type="button" onClick={() => retry()} className={buttonClass}>
        Try again
      </button>
    </CenteredPage>
  );
}
