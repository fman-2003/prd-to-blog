-- 0003_live_text: what an agent is generating while it works (its thinking
-- summary, then its output), shown live on the run page.
--
-- Only the server writes it (secret key). Users read it through the existing
-- run_steps_select_own policy and table grant, and Realtime already sends
-- run_steps changes, so no new policy or publication change is needed.
-- The server keeps only the newest 20,000 characters; the check is a backstop.

alter table public.run_steps
  add column live_text text not null default ''
  check (char_length(live_text) <= 20000);
