-- ============================================================================
--  WYB Restaurant - Supabase schema (Postgres + RLS + RPC).
--  Run once in: Supabase Dashboard -> SQL Editor (or `supabase db push`).
--  Money is stored as integer TZS. All order totals are computed on the server.
-- ============================================================================
create extension if not exists pgcrypto;

-- ---------- tables ----------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        text not null default 'customer' check (role in ('customer','admin','courier')),
  full_name   text not null default '',
  phone       text unique,
  regions     text[] not null default '{}',   -- admin/courier work regions ({} = everywhere)
  districts   text[] not null default '{}',
  region      text,                            -- customer's chosen area
  district    text,
  active      boolean not null default true,
  push_token  text,
  created_at  timestamptz not null default now()
);

create table if not exists public.service_areas (
  region       text not null,
  district     text not null,
  enabled      boolean not null default false,
  delivery_fee integer not null default 1000 check (delivery_fee >= 0),
  primary key (region, district)
);

create table if not exists public.menu_items (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 100),
  description text not null default '' check (char_length(description) <= 800),
  price       integer not null check (price > 0),
  image_url   text,
  kind        text not null default 'food' check (kind in ('food','drink')),
  meal_times  text[] not null default '{}',
  ingredients text[] not null default '{}',
  regions     text[] not null default '{}',   -- {} = available in every region
  available   boolean not null default true,
  order_count integer not null default 0,
  created_at  timestamptz not null default now()
);

create sequence if not exists public.order_seq start 10001;

create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique default ('WYB' || nextval('public.order_seq')),
  customer_id    uuid not null references public.profiles(id),
  courier_id     uuid references public.profiles(id),
  status         text not null default 'pending_payment'
                 check (status in ('pending_payment','received','preparing','ready','on_the_way','arrived','delivered','cancelled')),
  fulfillment    text not null check (fulfillment in ('delivery','pickup')),
  region         text not null,
  district       text not null,
  ward           text not null default '',
  note           text not null default '' check (char_length(note) <= 600),
  subtotal       integer not null,
  delivery_fee   integer not null default 0,
  total          integer not null,
  pay_phone      text,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','pending','paid','failed')),
  payment_ref    text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists orders_customer_idx on public.orders(customer_id, created_at desc);
create index if not exists orders_courier_idx  on public.orders(courier_id, status);
create index if not exists orders_area_idx     on public.orders(region, district, status);
create unique index if not exists orders_payment_ref_idx on public.orders(payment_ref) where payment_ref is not null;

create table if not exists public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  name         text not null,
  unit_price   integer not null,
  qty          integer not null check (qty between 1 and 50)
);
create index if not exists order_items_order_idx on public.order_items(order_id);

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  title      text not null,
  body       text not null default '',
  order_id   uuid references public.orders(id) on delete set null,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  thread_id  uuid not null references public.profiles(id) on delete cascade,  -- the customer/courier the thread belongs to
  sender_id  uuid not null references public.profiles(id),
  from_staff boolean not null default false,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_thread_idx on public.messages(thread_id, created_at);

create table if not exists public.onboarding_slides (
  id        uuid primary key default gen_random_uuid(),
  title     text not null,
  body      text not null default '',
  image_url text,
  sort      integer not null default 1,
  visible   boolean not null default true
);

create table if not exists public.app_settings (
  key   text primary key,
  value jsonb not null default '{}'
);

-- ---------- helper functions ------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.active);
$$;

create or replace function public.admin_covers(p_region text, p_district text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.active
      and ((cardinality(p.regions) = 0 and cardinality(p.districts) = 0)
           or p_region = any(p.regions) or p_district = any(p.districts))
  );
$$;

create or replace function public.notify(p_user uuid, p_title text, p_body text, p_order uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications(user_id, title, body, order_id) values (p_user, p_title, p_body, p_order);
$$;

create or replace function public.notify_admins(p_region text, p_district text, p_title text, p_body text, p_order uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications(user_id, title, body, order_id)
  select p.id, p_title, p_body, p_order from public.profiles p
  where p.role = 'admin' and p.active
    and ((cardinality(p.regions) = 0 and cardinality(p.districts) = 0) or p_region = any(p.regions) or p_district = any(p.districts));
$$;

-- ---------- profile bootstrap + guard --------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Self sign-ups are ALWAYS customers. Staff roles are set only by the admin-create-user function.
  insert into public.profiles(id, role, full_name, phone)
  values (new.id, 'customer', coalesce(new.raw_user_meta_data->>'full_name', ''), new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') = 'service_role' or public.is_admin() then return new; end if;
  if new.role is distinct from old.role or new.active is distinct from old.active or new.phone is distinct from old.phone
     or new.regions is distinct from old.regions or new.districts is distinct from old.districts then
    raise exception 'Huruhusiwi kubadilisha sehemu hii.';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard_trg on public.profiles;
create trigger profiles_guard_trg before update on public.profiles for each row execute function public.profiles_guard();

-- chat -> notifications
create or replace function public.messages_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.from_staff then perform public.notify(new.thread_id, 'Ujumbe mpya kutoka WYB', left(new.body, 140));
  else
    insert into public.notifications(user_id, title, body)
    select p.id, 'Ujumbe: ' || coalesce((select full_name from public.profiles where id = new.thread_id), 'Mteja'), left(new.body, 140)
    from public.profiles p where p.role = 'admin' and p.active;
  end if;
  return new;
end $$;
drop trigger if exists messages_notify_trg on public.messages;
create trigger messages_notify_trg after insert on public.messages for each row execute function public.messages_notify();

-- ---------- order RPCs ------------------------------------------------------
create or replace function public.create_order(
  p_lines jsonb, p_fulfillment text, p_region text, p_district text, p_ward text, p_note text, p_pay_phone text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid(); v_area public.service_areas; v_sub integer := 0; v_fee integer := 0;
  v_order uuid; v_line jsonb; v_item public.menu_items; v_qty integer;
begin
  if v_user is null then raise exception 'Hujaingia.'; end if;
  if not exists (select 1 from public.profiles where id = v_user and role = 'customer' and active) then raise exception 'Akaunti hii haiwezi kuagiza.'; end if;
  if p_fulfillment not in ('delivery','pickup') then raise exception 'Njia ya kupata oda si sahihi.'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 or jsonb_array_length(p_lines) > 30 then raise exception 'Oda haina vitu sahihi.'; end if;
  select * into v_area from public.service_areas where region = p_region and district = p_district and enabled;
  if not found then raise exception 'Huduma haipatikani eneo hili.'; end if;
  if p_fulfillment = 'delivery' then
    v_fee := v_area.delivery_fee;
    if coalesce(btrim(p_ward), '') = '' then raise exception 'Weka kata.'; end if;
  end if;

  for v_line in select * from jsonb_array_elements(p_lines) loop
    v_qty := (v_line ->> 'qty')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'Idadi si sahihi.'; end if;
    select * into v_item from public.menu_items where id = (v_line ->> 'menu_item_id')::uuid and available
      and (cardinality(regions) = 0 or p_region = any(regions));
    if not found then raise exception 'Mlo mmoja haupatikani tena.'; end if;
    v_sub := v_sub + v_item.price * v_qty;
  end loop;
  if v_sub + v_fee < 500 then raise exception 'Kiwango cha chini cha oda ni TZS 500.'; end if;

  insert into public.orders(customer_id, fulfillment, region, district, ward, note, subtotal, delivery_fee, total, pay_phone)
  values (v_user, p_fulfillment, p_region, p_district, coalesce(btrim(p_ward), ''), left(coalesce(p_note, ''), 600), v_sub, v_fee, v_sub + v_fee, p_pay_phone)
  returning id into v_order;

  insert into public.order_items(order_id, menu_item_id, name, unit_price, qty)
  select v_order, m.id, m.name, m.price, (l ->> 'qty')::integer
  from jsonb_array_elements(p_lines) l join public.menu_items m on m.id = (l ->> 'menu_item_id')::uuid;
  return v_order;
end $$;

create or replace function public.set_order_status(p_order uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders; v_admin boolean; v_title text; v_body text;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Oda haipo.'; end if;
  v_admin := public.admin_covers(o.region, o.district);

  if v_admin then
    if o.payment_status <> 'paid' then raise exception 'Oda haijalipiwa.'; end if;
    if not ((o.status = 'received' and p_status = 'preparing')
         or (o.status = 'preparing' and p_status = 'ready')
         or (o.status = 'ready' and o.fulfillment = 'pickup' and p_status = 'delivered')
         or (o.status not in ('delivered','cancelled') and p_status = 'cancelled')) then
      raise exception 'Hatua hii hairuhusiwi (% -> %).', o.status, p_status;
    end if;
  elsif o.courier_id is not null and o.courier_id = auth.uid() then
    if not ((o.status = 'on_the_way' and p_status = 'arrived') or (o.status = 'arrived' and p_status = 'delivered')) then
      raise exception 'Hatua hii hairuhusiwi.';
    end if;
  else
    raise exception 'Huruhusiwi.';
  end if;

  update public.orders set status = p_status, updated_at = now() where id = p_order;
  select t, b into v_title, v_body from (values
    ('preparing','Tunaandaa oda yako','Jikoni tunaandaa oda yako.'),
    ('ready','Oda iko tayari','Chakula chako kiko tayari.'),
    ('arrived','Msambazaji amefika','Msambazaji wako amefika, tafadhali mpokee.'),
    ('delivered','Asante kwa kuagiza WYB','Oda imefika. Karibu tena, na usisahau kutoa nyota.'),
    ('cancelled','Oda imesitishwa','Oda yako imesitishwa.')) as m(s, t, b) where m.s = p_status;
  perform public.notify(o.customer_id, v_title, v_body, o.id);
  if p_status = 'delivered' and not v_admin then
    perform public.notify_admins(o.region, o.district, 'Oda imefika', o.code || ' imekabidhiwa.', o.id);
  end if;
end $$;

create or replace function public.assign_courier(p_order uuid, p_courier uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders; c public.profiles;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Oda haipo.'; end if;
  if not public.admin_covers(o.region, o.district) then raise exception 'Huruhusiwi.'; end if;
  if o.payment_status <> 'paid' then raise exception 'Oda haijalipiwa.'; end if;
  if o.fulfillment <> 'delivery' then raise exception 'Oda hii inachukuliwa mwenyewe.'; end if;
  if o.status not in ('received','preparing','ready','on_the_way') then raise exception 'Oda haiwezi kupewa msambazaji sasa.'; end if;
  select * into c from public.profiles where id = p_courier and role = 'courier' and active;
  if not found then raise exception 'Msambazaji hapatikani.'; end if;
  update public.orders set courier_id = p_courier, status = 'on_the_way', updated_at = now() where id = p_order;
  perform public.notify(p_courier, 'Una oda mpya', o.code || ' - ' || o.ward || ', ' || o.district, o.id);
  perform public.notify(o.customer_id, 'Oda iko njiani', c.full_name || ' anakuletea oda yako.', o.id);
end $$;

-- Called ONLY by the payment edge functions (service role). Idempotent.
create or replace function public.apply_payment_result(p_order uuid, p_status text, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  -- Access control: EXECUTE is granted to service_role only (see privileges below).
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Oda haipo.'; end if;
  if o.payment_status = 'paid' then return; end if;
  if p_status = 'paid' then
    update public.orders set payment_status = 'paid', payment_ref = coalesce(p_ref, payment_ref),
      status = case when status = 'pending_payment' then 'received' else status end, updated_at = now() where id = p_order;
    update public.menu_items m set order_count = m.order_count + i.qty from public.order_items i where i.order_id = p_order and i.menu_item_id = m.id;
    perform public.notify(o.customer_id, 'Order yako imepokelewa', 'Tunaandaa oda yako, karibu.', o.id);
    perform public.notify_admins(o.region, o.district, 'Oda mpya', o.code || ' - ' || o.district, o.id);
  elsif p_status = 'failed' then
    update public.orders set payment_status = 'failed', updated_at = now() where id = p_order;
  end if;
end $$;

-- ---------- privileges ------------------------------------------------------
revoke all on function public.create_order(jsonb,text,text,text,text,text,text) from public, anon;
revoke all on function public.set_order_status(uuid,text) from public, anon;
revoke all on function public.assign_courier(uuid,uuid) from public, anon;
revoke all on function public.apply_payment_result(uuid,text,text) from public, anon, authenticated;
revoke all on function public.notify(uuid,text,text,uuid) from public, anon, authenticated;
revoke all on function public.notify_admins(text,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.create_order(jsonb,text,text,text,text,text,text) to authenticated;
grant execute on function public.set_order_status(uuid,text) to authenticated;
grant execute on function public.assign_courier(uuid,uuid) to authenticated;
grant execute on function public.apply_payment_result(uuid,text,text) to service_role;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.admin_covers(text,text) to authenticated;

-- ---------- row level security ---------------------------------------------
alter table public.profiles          enable row level security;
alter table public.service_areas     enable row level security;
alter table public.menu_items        enable row level security;
alter table public.orders            enable row level security;
alter table public.order_items       enable row level security;
alter table public.notifications     enable row level security;
alter table public.messages          enable row level security;
alter table public.onboarding_slides enable row level security;
alter table public.app_settings      enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (
  id = auth.uid() or public.is_admin()
  or exists (select 1 from public.orders o where o.customer_id = profiles.id and o.courier_id = auth.uid())
  or exists (select 1 from public.orders o where o.courier_id = profiles.id and o.customer_id = auth.uid()));
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists areas_read on public.service_areas;
create policy areas_read on public.service_areas for select to anon, authenticated using (true);
drop policy if exists areas_write on public.service_areas;
create policy areas_write on public.service_areas for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists menu_read on public.menu_items;
create policy menu_read on public.menu_items for select to anon, authenticated using (available or public.is_admin());
drop policy if exists menu_write on public.menu_items;
create policy menu_write on public.menu_items for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists slides_read on public.onboarding_slides;
create policy slides_read on public.onboarding_slides for select to anon, authenticated using (visible or public.is_admin());
drop policy if exists slides_write on public.onboarding_slides;
create policy slides_write on public.onboarding_slides for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists settings_read on public.app_settings;
create policy settings_read on public.app_settings for select to anon, authenticated using (true);
drop policy if exists settings_write on public.app_settings;
create policy settings_write on public.app_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists orders_read on public.orders;
create policy orders_read on public.orders for select to authenticated using (
  customer_id = auth.uid() or courier_id = auth.uid() or public.admin_covers(region, district));
-- no insert/update/delete policies on orders / order_items: all writes go through the RPCs above.
drop policy if exists order_items_read on public.order_items;
create policy order_items_read on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));

drop policy if exists notes_read on public.notifications;
create policy notes_read on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notes_update on public.notifications;
create policy notes_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated;

drop policy if exists msgs_read on public.messages;
create policy msgs_read on public.messages for select to authenticated using (thread_id = auth.uid() or public.is_admin());
drop policy if exists msgs_insert on public.messages;
create policy msgs_insert on public.messages for insert to authenticated with check (
  sender_id = auth.uid() and ((thread_id = auth.uid() and not from_staff) or (public.is_admin() and from_staff)));

-- table privileges (RLS still applies)
grant select on public.service_areas, public.menu_items, public.onboarding_slides, public.app_settings to anon;
grant select, insert, update, delete on public.service_areas, public.menu_items, public.onboarding_slides, public.app_settings to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.orders, public.order_items, public.notifications to authenticated;
grant select, insert on public.messages to authenticated;

-- ---------- storage (public images, admin-only writes) ----------------------
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;
drop policy if exists media_read on storage.objects;
create policy media_read on storage.objects for select using (bucket_id = 'media');
drop policy if exists media_write on storage.objects;
create policy media_write on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
drop policy if exists media_update on storage.objects;
create policy media_update on storage.objects for update to authenticated using (bucket_id = 'media' and public.is_admin());
drop policy if exists media_delete on storage.objects;
create policy media_delete on storage.objects for delete to authenticated using (bucket_id = 'media' and public.is_admin());

-- ---------- realtime --------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.orders, public.notifications, public.messages, public.menu_items, public.profiles, public.service_areas, public.onboarding_slides;
exception when duplicate_object then null; end $$;
