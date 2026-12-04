// Checks that Realtime sends run updates only to the run's owner.
// User B subscribes to user A's run id (as if B guessed it) and must hear nothing.
// Usage: npm run agent scripts/check-realtime.ts
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  admin,
  check,
  deleteUsers,
  runChecks,
  signedInUser,
  TEST_PRD,
} from "./test-users";

// Subscribes to one run and its steps; resolves once the subscription is live.
function listen(db: SupabaseClient, runId: string, events: string[]) {
  return new Promise<() => void>((resolve, reject) => {
    const channel = db
      .channel(`check-${runId}-${Math.random()}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "runs",
          filter: `id=eq.${runId}`,
        },
        (payload) => events.push(`runs:${payload.eventType}`),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "run_steps",
          filter: `run_id=eq.${runId}`,
          // Same columns as the run page asks for (components/use-live-run.ts).
          select: ["id", "status", "live_text"],
        },
        (payload) => {
          events.push(`run_steps:${payload.eventType}`);
          const row = payload.new as Record<string, unknown>;
          if (typeof row.live_text === "string" && row.live_text) {
            events.push(`live_text:${row.live_text}`);
          }
          if ("output" in row) events.push("run_steps:has-output-column");
        },
      )
      .subscribe((status, error) => {
        if (status === "SUBSCRIBED") resolve(() => db.removeChannel(channel));
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          reject(error ?? new Error(`subscribe ${status}`));
        }
      });
  });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const userIds: string[] = [];
  const stops: (() => void)[] = [];
  try {
    const a = await signedInUser("a");
    userIds.push(a.id);
    const b = await signedInUser("b");
    userIds.push(b.id);

    const { data: run, error } = await a.db
      .from("runs")
      .insert({
        user_id: a.id,
        prd_title: "Realtime check",
        prd_text: TEST_PRD,
      })
      .select("id")
      .single();
    if (error) throw error;

    const aEvents: string[] = [];
    const bEvents: string[] = [];
    stops.push(await listen(a.db, run.id, aEvents));
    stops.push(await listen(b.db, run.id, bEvents));
    // A change in the first instant after subscribing can be missed (seen once
    // in testing). The app covers that by refreshing on SUBSCRIBED; here we
    // just wait a moment so the check isn't flaky.
    await wait(1000);

    // What the pipeline does: update the run and log a step (secret key).
    await admin
      .from("runs")
      .update({ status: "running", current_stage: "researcher" })
      .eq("id", run.id);
    const { data: step } = await admin
      .from("run_steps")
      .insert({
        run_id: run.id,
        user_id: a.id,
        agent: "researcher",
        status: "running",
      })
      .select("id")
      .single();
    // What the step logger does while the agent works (lib/pipeline/live-text.ts).
    await wait(500);
    await admin
      .from("run_steps")
      .update({ live_text: "▸ Thinking\nchecking" })
      .eq("id", step?.id);
    await wait(4000); // give Realtime time to deliver

    check(
      "owner receives the run update",
      aEvents.includes("runs:UPDATE"),
      aEvents.join(", ") || "no events",
    );
    check(
      "owner receives the new step",
      aEvents.includes("run_steps:INSERT"),
      aEvents.join(", ") || "no events",
    );
    check(
      "owner receives live text as it is saved",
      aEvents.includes("live_text:▸ Thinking\nchecking"),
      aEvents.join(", ") || "no events",
    );
    check(
      "only the selected columns are sent (no output JSON)",
      !aEvents.includes("run_steps:has-output-column"),
      aEvents.join(", ") || "no events",
    );
    check(
      "another user receives nothing for that run",
      bEvents.length === 0,
      bEvents.join(", ") || "no events",
    );
  } finally {
    stops.forEach((stop) => stop());
    await deleteUsers(userIds);
  }
}

runChecks(main);
