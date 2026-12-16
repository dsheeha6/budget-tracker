-- "Can I afford this?": 3 free checks a month, unlimited with Pro.
-- Kept in the account, so reinstalling the app doesn't reset the count.
create table public.afford_checks (
  id         uuid not null, -- picked by the app; asking again about the same item reuses it
  user_id    uuid not null references auth.users (id) on delete cascade,
  month      date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index afford_checks_user_month_idx on public.afford_checks (user_id, month);

alter table public.afford_checks enable row level security;

create policy "afford_checks: read own" on public.afford_checks
  for select to authenticated using ((select auth.uid()) = user_id);

-- Read only: checks are added by the function below, never directly.
revoke all on public.afford_checks from anon, authenticated;
grant select on public.afford_checks to authenticated;

-- Uses one check. Returns {"allowed": bool, "left": int or null}; null = unlimited.
-- `today` is the phone's date, so the count resets on the 1st where you are.
create function public.use_afford_check(check_id uuid, today date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  free_checks constant int := 3;
  this_month date;
  pro boolean;
  used int;
  seen boolean;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  -- No time zone is more than a day from the server's date.
  if check_id is null or today is null or abs(today - current_date) > 1 then
    raise exception 'Bad date';
  end if;
  this_month := date_trunc('month', today)::date;

  -- The lock makes two checks at once count one after the other.
  select p.is_pro into pro from public.profiles p where p.id = me for update;
  if pro then
    return jsonb_build_object('allowed', true, 'left', null);
  end if;

  select count(*), coalesce(bool_or(c.id = check_id), false) into used, seen
  from public.afford_checks c
  where c.user_id = me and c.month = this_month;

  if not seen then
    if used >= free_checks then
      return jsonb_build_object('allowed', false, 'left', 0);
    end if;
    insert into public.afford_checks (id, user_id, month) values (check_id, me, this_month)
    on conflict (user_id, id) do update set month = excluded.month;
    used := used + 1;
  end if;
  return jsonb_build_object('allowed', true, 'left', greatest(free_checks - used, 0));
end;
$$;

revoke execute on function public.use_afford_check(uuid, date) from public, anon;
grant execute on function public.use_afford_check(uuid, date) to authenticated;
