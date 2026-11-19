-- 0002: at most one active (queued or running) run per user.
-- A partial unique index: it only covers rows matching the WHERE clause, so
-- finished runs don't count. The database rejects a second active run even if
-- two requests arrive at the same moment (error code 23505).

create unique index runs_one_active_per_user
  on public.runs (user_id)
  where status in ('queued', 'running');
