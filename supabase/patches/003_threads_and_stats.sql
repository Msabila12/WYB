-- Item 17: paginated inbox + server-side delivery stats (applied to production 2026-12-22)
create or replace function public.list_threads(p_limit int default 100)
returns table(thread_id uuid, name text, phone text, last_body text, last_at timestamptz, unread boolean)
language sql stable security invoker set search_path = public as $$
  select t.thread_id, t.full_name, t.phone, t.body, t.created_at, t.unread from (
    select distinct on (m.thread_id) m.thread_id, p.full_name, p.phone, m.body, m.created_at, not m.from_staff as unread
    from public.messages m join public.profiles p on p.id = m.thread_id
    order by m.thread_id, m.created_at desc
  ) t order by t.created_at desc limit greatest(1, least(p_limit, 200));
$$;
revoke all on function public.list_threads(int) from public, anon;
grant execute on function public.list_threads(int) to authenticated;

create or replace function public.delivery_stats()
returns jsonb language sql stable security invoker set search_path = public as $$
  with d as (
    select courier_id, (updated_at at time zone 'Africa/Dar_es_Salaam')::date as day
    from public.orders
    where status = 'delivered' and updated_at > now() - interval '32 days'
  ), tz as (select (now() at time zone 'Africa/Dar_es_Salaam')::date as t)
  select jsonb_build_object(
    'todayAll', (select count(*) from d, tz where d.day = tz.t),
    'today',    (select count(*) from d, tz where d.day = tz.t and d.courier_id is not null),
    'week',     (select count(*) from d, tz where d.day > tz.t - 7 and d.courier_id is not null),
    'month',    (select count(*) from d, tz where d.day > tz.t - 30 and d.courier_id is not null),
    'byCourierToday', coalesce((select jsonb_object_agg(x.courier_id, x.n) from (
        select d.courier_id, count(*) as n from d, tz where d.day = tz.t and d.courier_id is not null group by d.courier_id) x), '{}'::jsonb));
$$;
revoke all on function public.delivery_stats() from public, anon;
grant execute on function public.delivery_stats() to authenticated;