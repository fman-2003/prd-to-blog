"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

// Listens for changes to one run and its steps over Supabase Realtime, then
// re-renders the page from the server. RLS means users only hear their own rows.
export function LiveRefresh({ runId }: { runId: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Several rows often change at once; refresh once for the batch.
    const refreshSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 300);
    };

    const channel = supabase
      .channel(`run-${runId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "runs", filter: `id=eq.${runId}` },
        refreshSoon,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "run_steps",
          filter: `run_id=eq.${runId}`,
        },
        refreshSoon,
      )
      .subscribe((status) => {
        // Catch anything that changed before the subscription was ready.
        if (status === "SUBSCRIBED") refreshSoon();
      });

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [runId, router]);

  return null;
}
