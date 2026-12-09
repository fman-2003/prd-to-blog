// A stand-in for a Supabase client in unit tests. It records every query
// (table plus each chained method and its arguments) and answers with what
// the test's `respond` function returns, so no database is needed.
//
//   const { db, calls } = fakeSupabase((q) => q.method === "select" ? { data: [] } : {});
//   await db.from("runs").select("id").eq("user_id", "u1");
//   calls[0] -> { table: "runs", method: "select", ops: [["select", ["id"]], ["eq", ["user_id", "u1"]]] }

export type Op = [name: string, args: unknown[]];

export type Query = {
  table: string;
  // The first method: select, insert, update, upsert or delete.
  method: string;
  ops: Op[];
};

export type Result = {
  data?: unknown;
  error?: { message: string; code?: string } | null;
  count?: number | null;
};

export function fakeSupabase(respond: (query: Query) => Result = () => ({})) {
  const calls: Query[] = [];

  function from(table: string) {
    const query: Query = { table, method: "", ops: [] };
    calls.push(query);
    // A Proxy answers every method call (eq, select, order…) with itself, so
    // any chain works. Awaiting it calls then(), which gives the result.
    const builder: unknown = new Proxy(
      {},
      {
        get(_target, name: string) {
          if (name === "then") {
            return (resolve: (value: unknown) => void, reject: (error: unknown) => void) =>
              Promise.resolve()
                .then(() => ({ data: null, error: null, ...respond(query) }))
                .then(resolve, reject);
          }
          return (...args: unknown[]) => {
            query.method ||= name;
            query.ops.push([name, args]);
            return builder;
          };
        },
      },
    );
    return builder;
  }

  return { db: { from } as never, calls };
}

// The arguments of the first call to `name` in a query, e.g. argsOf(q, "eq").
export function argsOf(query: Query, name: string): unknown[] | undefined {
  return query.ops.find(([op]) => op === name)?.[1];
}

// Every call to `name` in a query, e.g. all .eq() filters.
export function allArgsOf(query: Query, name: string): unknown[][] {
  return query.ops.filter(([op]) => op === name).map(([, args]) => args);
}
