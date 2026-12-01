-- Repeating purchases (rent, subscriptions, insurance...). The app posts each
-- one as a normal transaction when its date arrives, so it counts toward that
-- month's spending like anything else.
create table public.recurring_transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null,
  amount      numeric(12, 2) not null check (amount > 0),
  merchant    text,
  note        text,
  -- Repeats every `every` units, e.g. 2 + 'week' = every other week.
  every       int not null default 1 check (every between 1 and 60),
  unit        text not null check (unit in ('week', 'month', 'year')),
  -- First date in the series; later dates count from it (the 31st stays the
  -- last day of short months instead of drifting).
  start_date  date not null,
  -- How many dates have been posted so far, and the next one due.
  posted      int not null default 0,
  next_date   date not null,
  end_date    date,
  paused      boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (id, user_id),
  foreign key (category_id, user_id) references public.categories (id, user_id)
);

create index recurring_transactions_user_next_idx on public.recurring_transactions (user_id, next_date);
create index recurring_transactions_category_idx on public.recurring_transactions (category_id);

alter table public.recurring_transactions enable row level security;
create policy "own rows" on public.recurring_transactions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Which repeating purchase a transaction came from. Stopping the repeat keeps
-- the purchases already posted.
alter table public.transactions
  add column recurring_id uuid references public.recurring_transactions (id) on delete set null;

-- Never post the same date twice (e.g. two tabs open at once).
alter table public.transactions
  add constraint transactions_recurring_date_key unique (recurring_id, date);
