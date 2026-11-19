-- 0001_init: runs and run_steps for the PRD-to-blog pipeline.
-- Users can read their own rows and create queued runs.
-- Only the server (secret key, which bypasses RLS) updates rows.

create type public.run_status as enum ('queued', 'running', 'completed', 'failed');
create type public.step_status as enum ('running', 'completed', 'failed');
create type public.agent_name as enum ('researcher', 'writer', 'fact_checker', 'style_editor');

-- Keeps updated_at current on every update.
create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- runs: one row per PRD submitted ---------------------------------------

create table public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  prd_title text not null check (char_length(prd_title) between 1 and 200),
  prd_text text not null check (char_length(prd_text) between 1 and 50000),
  status public.run_status not null default 'queued',
  current_stage text,
  revision_count int not null default 0,
  final_article jsonb,
  error text,
  total_input_tokens int not null default 0,
  total_output_tokens int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index runs_user_created_idx on public.runs (user_id, created_at desc);

create trigger runs_set_updated_at before update on public.runs
  for each row execute function public.set_updated_at();

-- run_steps: one row per agent attempt ----------------------------------

create table public.run_steps (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.runs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  agent public.agent_name not null,
  attempt int not null default 1,
  status public.step_status not null default 'running',
  input jsonb,
  output jsonb,
  model text,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  duration_ms int,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create index run_steps_run_started_idx on public.run_steps (run_id, started_at);

-- Access: explicit grants, so nothing depends on project defaults --------

revoke all on public.runs, public.run_steps from anon, authenticated;
grant select, insert on public.runs to authenticated;
grant select on public.run_steps to authenticated;
grant all on public.runs, public.run_steps to service_role;

-- Row Level Security -----------------------------------------------------

alter table public.runs enable row level security;
alter table public.run_steps enable row level security;

-- (select auth.uid()) is computed once per query instead of once per row.
create policy "runs_select_own" on public.runs
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Users may only create a fresh, queued run for themselves.
-- Results, tokens and status are written by the server only.
create policy "runs_insert_own_queued" on public.runs
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'queued'
    and current_stage is null
    and revision_count = 0
    and final_article is null
    and error is null
    and total_input_tokens = 0
    and total_output_tokens = 0
  );

create policy "run_steps_select_own" on public.run_steps
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Realtime: push row changes to the browser (respects RLS) ----------------

alter publication supabase_realtime add table public.runs, public.run_steps;
