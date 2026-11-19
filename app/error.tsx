"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import { buttonClass } from "@/components/ui";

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
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-6 py-12">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-zinc-500">
        We could not load this page. Please try again.
      </p>
      <button type="button" onClick={() => retry()} className={buttonClass}>
        Try again
      </button>
    </main>
  );
}
