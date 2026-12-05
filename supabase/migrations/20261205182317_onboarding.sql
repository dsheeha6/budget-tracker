-- First-run setup with Penny, her Home tour, and one-time tips on other tabs.
alter table public.profiles
  add column onboarded_at timestamptz,               -- finished or skipped the setup steps
  add column tour_done_at timestamptz,               -- finished or skipped Penny's Home tour
  add column tips_seen text[] not null default '{}'; -- one-time tips dismissed, e.g. {goals}

grant update (onboarded_at, tour_done_at, tips_seen) on public.profiles to authenticated;

-- Accounts that already have categories have set things up: skip it all for them.
update public.profiles p
set onboarded_at = now(), tour_done_at = now(), tips_seen = '{budgets,goals,settings}'
where exists (select 1 from public.categories c where c.user_id = p.id);
