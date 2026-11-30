-- When a board first listed jobs, and a weekly count of boards found and activated.
alter table public.boards add column activated_at timestamptz;
update public.boards set activated_at = last_attempt_at where status = 'active';

create function private.stamp_board_activation() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'active' and new.activated_at is null then
    new.activated_at := now();
  end if;
  return new;
end $$;

create trigger boards_activation before insert or update on public.boards
  for each row execute function private.stamp_board_activation();

-- Weeks start on Monday, India time. Weeks with nothing are listed as zero.
create function public.board_weekly_report(weeks int default 8)
returns table (week date, discovered int, activated int)
language sql stable set search_path = '' as $$
  with monday as (
    select (date_trunc('week', now() at time zone 'Asia/Kolkata')::date - 7 * n) as week
    from generate_series(0, greatest(weeks, 1) - 1) n
  )
  select
    m.week,
    (select count(*)::int from public.boards b
      where not b.is_demo and b.added_by = 'discovery'
        and date_trunc('week', b.created_at at time zone 'Asia/Kolkata')::date = m.week),
    (select count(*)::int from public.boards b
      where not b.is_demo
        and date_trunc('week', b.activated_at at time zone 'Asia/Kolkata')::date = m.week)
  from monday m
  order by m.week desc
$$;

revoke execute on function public.board_weekly_report(int) from public, anon, authenticated;
grant execute on function public.board_weekly_report(int) to service_role;
