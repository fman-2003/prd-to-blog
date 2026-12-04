"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type StepChange = { id?: string; status?: string; live_text?: string };

// Listens for changes to one run and its steps over Supabase Realtime while
// the run is active. RLS means users only hear their own rows.
// - Live text (a running step's update) is returned, keyed by step id, and
//   shown straight away.
// - Anything else (a new step, a finished step, the run itself) re-renders
//   the page from the server.
export function useLiveRun(runId: string, active: boolean) {
  const router = useRouter();
  const [liveText, setLiveText] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let unsubscribe = () => {};

    // Several rows often change at once; refresh once for the batch.
    const refreshSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 300);
    };

    // The Supabase client is about a quarter of the app's JavaScript and only
    // live runs need it, so it is downloaded here, on demand, instead of with
    // every run page. import() loads a module when this line runs.
    import("@/lib/supabase/browser")
      .then(({ createClient }) => {
        // The user left the page (or the run ended) while it was loading.
        if (stopped) return;
        const supabase = createClient();

        const channel = supabase
          .channel(`run-${runId}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "runs",
              filter: `id=eq.${runId}`,
            },
            refreshSoon,
          )
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "run_steps",
              filter: `run_id=eq.${runId}`,
              // Only these columns are sent, not the large input/output JSON.
              select: ["id", "status", "live_text"],
            },
            (payload) => {
              const step = payload.new as StepChange;
              if (payload.eventType === "UPDATE" && step.status === "running") {
                if (step.id) {
                  const { id, live_text = "" } = step;
                  setLiveText((current) => ({ ...current, [id]: live_text }));
                }
                return;
              }
              refreshSoon();
            },
          )
          .subscribe((status) => {
            // Catch anything that changed before the subscription was ready.
            if (status === "SUBSCRIBED") refreshSoon();
          });

        unsubscribe = () => supabase.removeChannel(channel);
      })
      .catch((error) => {
        // For example a lost connection while downloading. The page still
        // works; it just won't update live until it is reloaded.
        console.error("Live updates could not start", error);
      });

    return () => {
      stopped = true;
      clearTimeout(timer);
      unsubscribe();
    };
  }, [runId, active, router]);

  return liveText;
}
