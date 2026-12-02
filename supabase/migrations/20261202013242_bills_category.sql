-- Bills live apart from budget categories. Each user gets one hidden "Bills"
-- category that bill payments are filed under; it never shows in the category
-- lists, and its budget each month is whatever bills are due that month.
alter table public.categories
  add column kind text not null default 'budget' check (kind in ('budget', 'bills'));
create unique index categories_one_bills_per_user on public.categories (user_id) where kind = 'bills';

-- A bill's own name and icon (e.g. 🎵 Spotify), shown in Budgets and Spending.
alter table public.recurring_transactions add column icon text not null default '🔁';
