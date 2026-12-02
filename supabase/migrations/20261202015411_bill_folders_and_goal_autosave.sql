-- Bills can sit in a folder (e.g. Housing, Subscriptions), same folders as categories.
alter table public.recurring_transactions add column group_id uuid;
alter table public.recurring_transactions
  add constraint recurring_transactions_group_fk foreign key (group_id, user_id)
  references public.category_groups (id, user_id) on delete set null (group_id);
create index recurring_transactions_group_idx on public.recurring_transactions (group_id, user_id);

-- What a goal is for: saving up, investing, paying off a debt, or a fund.
alter table public.savings_goals
  add column kind text not null default 'saving' check (kind in ('saving', 'investing', 'debt', 'fund'));

-- Auto-save: put a set amount toward a goal on a schedule. Each date is added
-- as a contribution when it arrives (same date math as bills).
create table public.goal_autosaves (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id    uuid not null,
  amount     numeric(12, 2) not null check (amount > 0),
  every      int not null default 1 check (every between 1 and 60),
  unit       text not null check (unit in ('week', 'month', 'year')),
  start_date date not null,
  posted     int not null default 0,
  next_date  date not null,
  paused     boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  unique (goal_id),
  foreign key (goal_id, user_id) references public.savings_goals (id, user_id) on delete cascade
);
create index goal_autosaves_user_next_idx on public.goal_autosaves (user_id, next_date);

alter table public.goal_autosaves enable row level security;
create policy "own rows" on public.goal_autosaves for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table public.goal_contributions
  add column autosave_id uuid references public.goal_autosaves (id) on delete set null;
alter table public.goal_contributions
  add constraint goal_contributions_autosave_date_key unique (autosave_id, date);
