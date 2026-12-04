-- 0004_agent_settings: each user's model and effort choice per agent, set on
-- the Agents page. One row per user and agent; no row means the app default.
-- The style editor is fixed, so it can't have a row.
--
-- The model is stored as "opus" or "sonnet", not a full model id, so a newer
-- model can replace one in code (lib/ai/models.ts) without a migration.
-- (user_id, agent) is the primary key: the save is an upsert on that pair.

create table public.agent_settings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  agent public.agent_name not null check (agent <> 'style_editor'),
  model text not null check (model in ('opus', 'sonnet')),
  effort text not null check (effort in ('medium', 'high')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, agent)
);

create trigger agent_settings_set_updated_at before update on public.agent_settings
  for each row execute function public.set_updated_at();

-- Access: users read and write only their own rows. No delete needed.
revoke all on public.agent_settings from anon, authenticated;
grant select, insert, update on public.agent_settings to authenticated;
grant all on public.agent_settings to service_role;

alter table public.agent_settings enable row level security;

create policy "agent_settings_select_own" on public.agent_settings
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "agent_settings_insert_own" on public.agent_settings
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "agent_settings_update_own" on public.agent_settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
