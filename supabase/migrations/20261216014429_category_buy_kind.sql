-- "Can I afford this?" asks if a purchase is a need or a want, and starts from
-- the last pick for that category. Null = never asked.
alter table public.categories
  add column buy_kind text check (buy_kind in ('need', 'want'));
