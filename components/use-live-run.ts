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

    async function start() {
      // The Supabase client is about a quarter of the app's JavaScript and
      // only live runs need it, so it is downloaded here, on demand, instead
      // of with every run page. import() loads a module when this line runs.
      const { createClient } = await import("@/lib/supabase/browser");
      const supabase = createClient();

      // Give Realtime the signed-in user's token before joining. A new client
      // reads the login cookie a moment after it is created, so without this
      // the join goes out with no token, as the public "anon" role. RLS shuts
      // that role out, and no changes ever arrive.
      await supabase.realtime.setAuth();

      // The user left the page (or the run ended) while this was loading.
      if (stopped) return;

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
        // The server reports a rejected change subscription here, not
        // through subscribe(), so log it: otherwise it fails silently.
        .on("system", {}, (payload) => {
          if (payload.status === "error") {
            console.error("Live updates failed", payload.message);
          }
        })
        .subscribe((status, error) => {
          // Catch anything that changed before the subscription was ready.
          if (status === "SUBSCRIBED") refreshSoon();
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.error("Live updates failed", status, error);
          }
        });

      unsubscribe = () => supabase.removeChannel(channel);
    }

    start().catch((error) => {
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
