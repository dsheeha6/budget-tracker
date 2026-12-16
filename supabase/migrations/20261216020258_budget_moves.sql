-- Moving money between categories for one month, e.g. $8 from Eating out to
-- Haircut. The new amounts go in category_budgets for that month only, so next
-- month goes back to the regular budgets. This table remembers each move, so a
-- retry can't move it twice and it can be undone.
create table public.budget_moves (
  id          uuid not null, -- picked by the app
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month       date not null check (extract(day from month) = 1),
  to_category uuid not null,
  parts       jsonb not null, -- [{"id": category, "amount": 8}]
  undone      boolean not null default false,
  created_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create index budget_moves_user_month_idx on public.budget_moves (user_id, month);

alter table public.budget_moves enable row level security;

create policy "own rows" on public.budget_moves for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.budget_moves from anon;

-- Changes one category's budget for one month. Going below $0 fails the
-- table's own check, which cancels the whole move.
create function public.shift_budget(category uuid, for_month date, delta numeric)
returns void
language plpgsql
set search_path = ''
as $$
declare
  regular numeric;
begin
  select c.monthly_budget into regular from public.categories c
  where c.id = category and c.user_id = (select auth.uid()) and c.kind = 'budget'
  for update;
  if not found then
    raise exception 'Category not found';
  end if;
  update public.category_budgets b set amount = b.amount + delta
  where b.category_id = category and b.month = for_month;
  if not found then
    insert into public.category_budgets (category_id, month, amount) values (category, for_month, regular + delta);
  end if;
end;
$$;

-- `today` is the phone's date; only the current month can be changed.
create function public.move_budget(move_id uuid, to_category uuid, parts jsonb, today date)
returns void
language plpgsql
set search_path = ''
as $$
declare
  this_month date := date_trunc('month', today)::date;
  part jsonb;
  amount numeric;
  total numeric := 0;
begin
  if abs(today - current_date) > 1 then
    raise exception 'Bad date';
  end if;
  insert into public.budget_moves (id, month, to_category, parts)
  values (move_id, this_month, to_category, parts)
  on conflict do nothing;
  if not found then
    return; -- already moved; the first reply got lost
  end if;
  for part in select * from jsonb_array_elements(parts) loop
    amount := round((part ->> 'amount')::numeric, 2);
    if amount is null or amount <= 0 or (part ->> 'id')::uuid = to_category then
      raise exception 'Bad move';
    end if;
    perform public.shift_budget((part ->> 'id')::uuid, this_month, -amount);
    total := total + amount;
  end loop;
  if total <= 0 then
    raise exception 'Bad move';
  end if;
  perform public.shift_budget(to_category, this_month, total);
end;
$$;

create function public.undo_budget_move(move_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  move public.budget_moves;
  part jsonb;
  total numeric := 0;
begin
  update public.budget_moves m set undone = true
  where m.id = move_id and m.user_id = (select auth.uid()) and not m.undone
  returning * into move;
  if not found then
    return; -- already undone
  end if;
  for part in select * from jsonb_array_elements(move.parts) loop
    perform public.shift_budget((part ->> 'id')::uuid, move.month, round((part ->> 'amount')::numeric, 2));
    total := total + round((part ->> 'amount')::numeric, 2);
  end loop;
  perform public.shift_budget(move.to_category, move.month, -total);
end;
$$;

revoke execute on function public.shift_budget(uuid, date, numeric) from public, anon;
revoke execute on function public.move_budget(uuid, uuid, jsonb, date) from public, anon;
revoke execute on function public.undo_budget_move(uuid) from public, anon;
grant execute on function public.shift_budget(uuid, date, numeric) to authenticated;
grant execute on function public.move_budget(uuid, uuid, jsonb, date) to authenticated;
grant execute on function public.undo_budget_move(uuid) to authenticated;

-- Editing a regular budget applies to this month onward. A month with a move
-- has its own amount, so shift that by the same difference.
create function public.keep_moves_on_budget_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.category_budgets b
  set amount = greatest(0, b.amount + new.monthly_budget - old.monthly_budget)
  where b.category_id = new.id
    and b.month = date_trunc('month', current_date)::date
    and exists (
      select 1 from public.budget_moves m
      where m.user_id = new.user_id and m.month = b.month
        and (m.to_category = new.id or m.parts @> jsonb_build_array(jsonb_build_object('id', new.id)))
    );
  return new;
end;
$$;

revoke execute on function public.keep_moves_on_budget_change() from public, anon, authenticated;

create trigger keep_moves_on_budget_change
  after update of monthly_budget on public.categories
  for each row when (old.monthly_budget is distinct from new.monthly_budget)
  execute function public.keep_moves_on_budget_change();
