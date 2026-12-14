-- Lets someone delete their own account from the app (an App Store rule).
-- It takes no arguments, so it can only ever delete whoever is signed in.
-- Receipt photos are removed by the app first: storage files can't be deleted here.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  -- These point at categories without a cascade, so they go first.
  delete from public.receipt_items where user_id = me;
  delete from public.transactions where user_id = me;
  -- Every other table cascades from the account.
  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
