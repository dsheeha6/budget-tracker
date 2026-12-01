-- Deleting a category also stops its repeating purchases (a category with
-- posted purchases is archived instead, so this only hits unused ones).
alter table public.recurring_transactions
  drop constraint recurring_transactions_category_id_user_id_fkey,
  add constraint recurring_transactions_category_id_user_id_fkey
    foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade;
