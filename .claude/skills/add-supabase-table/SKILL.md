---
name: add-supabase-table
description: Add or change a Supabase (Postgres) table with a migration and Row Level Security policies. Use when the user wants a new table, column, enum or index, or asks to store new data.
---

# Add a Supabase table

1. **New migration file:** `supabase/migrations/NNNN_<what>.sql`, numbered after the last one. Never edit a migration that has already run; add a new one.

2. **Table rules:**
   - `id uuid primary key default gen_random_uuid()`
   - `user_id uuid not null references auth.users on delete cascade` on every user-owned table
   - `created_at timestamptz not null default now()` (and `updated_at` if rows change)
   - Foreign keys to parent rows use `on delete cascade`
   - Put a size limit on free text, e.g. `check (char_length(x) <= 50000)`
   - Add an index for every common query, e.g. `(user_id, created_at desc)`

3. **Row Level Security, always:**
   ```sql
   alter table public.x enable row level security;
   create policy "x_select_own" on public.x for select to authenticated
     using ((select auth.uid()) = user_id);
   ```
   - Add `insert` (with `with check`), `update` or `delete` policies only when users really need to do that.
   - Writes that only the server does go through the secret-key client (`lib/supabase/admin.ts`), which bypasses RLS. Never use it with user-supplied ids without checking ownership first.
   - `(select auth.uid())` instead of bare `auth.uid()` lets Postgres compute it once per query (faster).

4. **Realtime** (only if the browser needs live updates): `alter publication supabase_realtime add table public.x;`. Realtime respects RLS.

5. **Apply and check:**
   - Run the migration: the user pastes the file into the Supabase SQL Editor (the CLI is not installed).
   - Confirm the table exists with the secret key: `curl "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/<table>?select=id&limit=1"` with `apikey` and `Authorization: Bearer` set to `$SUPABASE_SECRET_KEY` (load `.env.local` first with `set -a; . ./.env.local; set +a`).
   - Add the new table's rules to `scripts/check-rls.ts` and run `npm run agent scripts/check-rls.ts`. It creates two temporary users, tests what each can and can't do, then deletes them. Shared helpers are in `scripts/test-users.ts`.
   - If the table is in Realtime, add it to `scripts/check-realtime.ts` (owner gets events, another user gets none) and run it.

6. **Update** the Zod schemas and TypeScript types that read or write this table.
