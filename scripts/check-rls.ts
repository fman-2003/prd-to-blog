// Checks Row Level Security and run limits with two temporary users, then
// deletes them. Usage: npm run agent scripts/check-rls.ts
import { failStuckRuns } from "@/lib/pipeline/stuck-runs";
import {
  admin,
  check,
  deleteUsers,
  runChecks,
  signedInUser,
  TEST_PRD as PRD,
} from "./test-users";

async function main() {
  const userIds: string[] = [];
  try {
    const a = await signedInUser("a");
    userIds.push(a.id);
    const b = await signedInUser("b");
    userIds.push(b.id);

    const own = await a.db
      .from("runs")
      .insert({ user_id: a.id, prd_title: "A's run", prd_text: PRD })
      .select("id")
      .single();
    check(
      "user can create a queued run for themselves",
      !own.error,
      own.error?.message,
    );
    const runId = own.data?.id;

    const second = await a.db
      .from("runs")
      .insert({ user_id: a.id, prd_title: "Second", prd_text: PRD });
    check(
      "user cannot have two active runs at once",
      second.error?.code === "23505",
      second.error?.code ?? "insert succeeded",
    );

    const fakeDone = await a.db
      .from("runs")
      .insert({
        user_id: a.id,
        prd_title: "x",
        prd_text: PRD,
        status: "completed",
      });
    check(
      "user cannot create a run marked completed",
      Boolean(fakeDone.error),
      fakeDone.error?.code,
    );

    const forOther = await a.db
      .from("runs")
      .insert({ user_id: b.id, prd_title: "x", prd_text: PRD });
    check(
      "user cannot create a run for another user",
      Boolean(forOther.error),
      forOther.error?.code,
    );

    const bList = await b.db.from("runs").select("id");
    check(
      "user B sees none of A's runs",
      !bList.error && bList.data?.length === 0,
      `${bList.data?.length} rows`,
    );

    const bDirect = await b.db.from("runs").select("id").eq("id", runId);
    check(
      "user B cannot read A's run by id",
      !bDirect.error && bDirect.data?.length === 0,
      `${bDirect.data?.length} rows`,
    );

    const aUpdate = await a.db
      .from("runs")
      .update({ status: "completed" })
      .eq("id", runId)
      .select("id");
    check(
      "user cannot update their own run",
      Boolean(aUpdate.error) || aUpdate.data?.length === 0,
      aUpdate.error?.code,
    );

    const aList = await a.db.from("runs").select("id");
    check(
      "user A sees exactly their own run",
      aList.data?.length === 1,
      `${aList.data?.length} rows`,
    );

    // Stuck-run cleanup: finish A's run, then add one that stopped an hour ago.
    // (Inserting sets updated_at directly; the update trigger doesn't run.)
    await admin.from("runs").update({ status: "completed" }).eq("id", runId);
    const hourAgo = new Date(Date.now() - 60 * 60_000).toISOString();
    const { data: stale } = await admin
      .from("runs")
      .insert({
        user_id: a.id,
        prd_title: "Stale",
        prd_text: PRD,
        status: "running",
        updated_at: hourAgo,
      })
      .select("id")
      .single();
    await failStuckRuns(a.id);
    const { data: after } = await admin
      .from("runs")
      .select("status")
      .eq("id", stale?.id)
      .single();
    check(
      "a run with no progress for 15+ minutes is marked failed",
      after?.status === "failed",
      after?.status,
    );
  } finally {
    await deleteUsers(userIds);
  }
}

runChecks(main);
