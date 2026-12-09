-- Security + lifecycle test. Needs the Supabase-like stubs (auth.uid(), roles) or a real Supabase local stack.
-- Run:  psql -v ON_ERROR_STOP=1 -f schema.sql -f seed.sql -f tests/rls_test.sql
\set ON_ERROR_STOP on
begin;
grant insert on storage.objects to authenticated;
update public.menu_items set order_count = 0;  -- make the test independent of earlier data (rolled back at the end)

create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.as_anon() returns void language plpgsql as $$
begin reset role; perform set_config('request.jwt.claims', '{"role":"anon"}', true); execute 'set local role anon'; end $$;
create or replace function pg_temp.as_service() returns void language plpgsql as $$
begin reset role; perform set_config('request.jwt.claims', '{"role":"service_role"}', true); execute 'set local role service_role'; end $$;
create or replace function pg_temp.fails(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok   % (%)', label, left(sqlerrm, 60); return; end;
  raise exception 'SECURITY HOLE: % was allowed', label;
end $$;
create or replace function pg_temp.check(c boolean, label text) returns void language plpgsql as $$
begin if not c then raise exception 'FAIL: %', label; end if; raise notice 'ok   %', label; end $$;

-- users (the trigger must make every self sign-up a customer)
reset role;
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','admin@x','{"full_name":"Main Admin","phone":"255672062020","role":"admin"}'),
 ('00000000-0000-0000-0000-0000000000a2','arusha@x','{"full_name":"Arusha Admin","phone":"255711111111"}'),
 ('00000000-0000-0000-0000-0000000000c1','emma@x','{"full_name":"Emma","phone":"255615062013"}'),
 ('00000000-0000-0000-0000-0000000000c2','juma@x','{"full_name":"Juma","phone":"255700000002"}'),
 ('00000000-0000-0000-0000-0000000000b1','baraka@x','{"full_name":"Baraka","phone":"255795062032"}'),
 ('00000000-0000-0000-0000-0000000000b2','other@x','{"full_name":"Other","phone":"255788888888"}');
select pg_temp.check((select role from profiles where id='00000000-0000-0000-0000-0000000000a1')='customer', 'metadata cannot grant admin role at sign-up');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select pg_temp.fails($$update profiles set role='admin' where id='00000000-0000-0000-0000-0000000000b1'$$, 'customer cannot promote self to admin');
select pg_temp.fails($$update profiles set active=true, phone='255700000000' where id='00000000-0000-0000-0000-0000000000b1'$$, 'customer cannot change phone/active');
update profiles set full_name='Baraka Stephan', region='Dar es Salaam', district='Ilala' where id='00000000-0000-0000-0000-0000000000b1';
select pg_temp.check(true, 'customer can edit own name and area');

-- staff are provisioned by the edge function (service role)
select pg_temp.as_service();
update profiles set role='admin' where id='00000000-0000-0000-0000-0000000000a1';
update profiles set role='admin', regions=array['Arusha'] where id='00000000-0000-0000-0000-0000000000a2';
update profiles set role='courier', regions=array['Dar es Salaam'], districts=array['Ilala'] where id in ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000c2');

-- guests
select pg_temp.as_anon();
select pg_temp.check((select count(*) from menu_items)>0 and (select count(*) from service_areas)>0 and (select count(*) from onboarding_slides)>0, 'guests can browse menu, areas, slides');
select pg_temp.fails($$select * from orders$$, 'guests cannot read orders');
select pg_temp.fails($$select * from profiles$$, 'guests cannot read profiles');
select pg_temp.fails($$select create_order('[]','pickup','Dar es Salaam','Ilala','','','x')$$, 'guests cannot create orders');

-- customer creates an order
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
create temp table t(id uuid);
grant all on t to authenticated, anon, service_role;
insert into t select create_order(
  jsonb_build_array(jsonb_build_object('menu_item_id',(select id from menu_items where name='Pilau nyama'),'qty',2),
                    jsonb_build_object('menu_item_id',(select id from menu_items where name='Soda'),'qty',1)),
  'delivery','Dar es Salaam','Ilala','Gerezani','bila kachumbari','255795062032');
select pg_temp.check((select total from orders where id=(select id from t))=500*2+1000+1000, 'server computes total = items + delivery fee (3000)');
select pg_temp.check((select code from orders where id=(select id from t)) like 'WYB%', 'order code generated');
select pg_temp.fails($$select create_order(jsonb_build_array(jsonb_build_object('menu_item_id',(select id from menu_items limit 1),'qty',1)),'delivery','Geita','Chato','x','','x')$$, 'disabled area rejected');
select pg_temp.fails($$select create_order(jsonb_build_array(jsonb_build_object('menu_item_id',(select id from menu_items limit 1),'qty',0)),'pickup','Dar es Salaam','Ilala','','','x')$$, 'qty 0 rejected');
select pg_temp.fails($$select create_order(jsonb_build_array(jsonb_build_object('menu_item_id',(select id from menu_items limit 1),'qty',51)),'pickup','Dar es Salaam','Ilala','','','x')$$, 'qty 51 rejected');
select pg_temp.fails($$select create_order(jsonb_build_array(jsonb_build_object('menu_item_id',gen_random_uuid(),'qty',1)),'pickup','Dar es Salaam','Ilala','','','x')$$, 'unknown item rejected');
select pg_temp.fails($$select create_order(jsonb_build_array(jsonb_build_object('menu_item_id',(select id from menu_items limit 1),'qty',1)),'delivery','Dar es Salaam','Ilala','','','x')$$, 'delivery without ward rejected');
select pg_temp.fails($$insert into orders(customer_id,fulfillment,region,district,subtotal,total) values ('00000000-0000-0000-0000-0000000000b1','pickup','Dar es Salaam','Ilala',1,1)$$, 'customer cannot insert orders directly (price forging)');
select pg_temp.fails($$update orders set total=1$$, 'customer cannot update orders directly');
select pg_temp.fails($$select apply_payment_result((select id from t),'paid','FAKE')$$, 'customer cannot mark own order paid');
select pg_temp.fails($$select set_order_status((select id from t),'delivered')$$, 'customer cannot change order status');

-- admin cannot touch unpaid orders
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.fails($$select set_order_status((select id from t),'preparing')$$, 'admin cannot progress an unpaid order');

-- payment confirmed by the webhook (service role), twice (idempotent)
select pg_temp.as_service();
select apply_payment_result((select id from t),'paid','SNP-REF-1');
select apply_payment_result((select id from t),'paid','SNP-REF-1');
select pg_temp.check((select status||payment_status from orders where id=(select id from t))='receivedpaid', 'payment confirmation moves order to received/paid');
select pg_temp.check((select order_count from menu_items where name='Pilau nyama')=2, 'order_count incremented exactly once');
select pg_temp.check((select count(*) from notifications where title='Oda mpya')=1, 'only the covering admin was notified (Arusha admin was not)');

-- scoping
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check((select count(*) from orders)=0, 'Arusha admin cannot see Dar es Salaam orders');
select pg_temp.fails($$select set_order_status((select id from t),'preparing')$$, 'Arusha admin cannot progress Dar order');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select pg_temp.check((select count(*) from orders)=0 and (select count(*) from order_items)=0 and (select count(*) from notifications)=0, 'other customer sees no foreign orders/items/notifications');
select pg_temp.check((select count(*) from profiles where id='00000000-0000-0000-0000-0000000000b1')=0, 'other customer cannot read foreign profile');

-- kitchen + courier
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.fails($$select set_order_status((select id from t),'ready')$$, 'cannot skip received -> ready');
select set_order_status((select id from t),'preparing');
select set_order_status((select id from t),'ready');
select pg_temp.fails($$select assign_courier((select id from t),'00000000-0000-0000-0000-0000000000b2')$$, 'cannot assign a non-courier');
select assign_courier((select id from t),'00000000-0000-0000-0000-0000000000c1');
select pg_temp.check((select status||courier_id::text from orders where id=(select id from t))='on_the_way00000000-0000-0000-0000-0000000000c1', 'courier assigned -> on_the_way');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
select pg_temp.check((select count(*) from orders)=0, 'other courier sees nothing');
select pg_temp.fails($$select set_order_status((select id from t),'arrived')$$, 'unassigned courier cannot update the order');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select pg_temp.check((select count(*) from orders)=1 and (select count(*) from profiles where id='00000000-0000-0000-0000-0000000000b1')=1, 'assigned courier sees the order and its customer');
select pg_temp.fails($$select set_order_status((select id from t),'ready')$$, 'courier cannot do kitchen steps');
select pg_temp.fails($$select set_order_status((select id from t),'delivered')$$, 'courier cannot skip arrived');
select set_order_status((select id from t),'arrived');
select set_order_status((select id from t),'delivered');

-- customer view
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select pg_temp.check((select count(*) from notifications where title in ('Order yako imepokelewa','Tunaandaa oda yako','Oda iko tayari','Oda iko njiani','Msambazaji amefika','Asante kwa kuagiza WYB'))=6, 'customer received all 6 status notifications');
select pg_temp.check((select count(*) from profiles where id='00000000-0000-0000-0000-0000000000c1')=1, 'customer can see their courier');
select pg_temp.fails($$update notifications set title='x'$$, 'customer cannot rewrite notification text');
update notifications set read=true;
select pg_temp.check((select count(*) from notifications where not read)=0, 'customer can mark notifications read');

-- chat
insert into messages(thread_id,sender_id,from_staff,body) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000b1',false,'Asante, chakula kilikuwa kitamu');
select pg_temp.fails($$insert into messages(thread_id,sender_id,from_staff,body) values ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000b1',false,'spam')$$, 'cannot post into another thread');
select pg_temp.fails($$insert into messages(thread_id,sender_id,from_staff,body) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000b1',true,'fake staff')$$, 'cannot impersonate staff');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check((select count(*) from messages)=1, 'admin sees the thread');
insert into messages(thread_id,sender_id,from_staff,body) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a1',true,'Karibu tena');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select pg_temp.check((select count(*) from messages)=0, 'other customer cannot read the thread');

-- storage
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into storage.objects(bucket_id,name) values ('media','menu/a.webp');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select pg_temp.fails($$insert into storage.objects(bucket_id,name) values ('media','menu/evil.webp')$$, 'customer cannot upload to media bucket');

-- admin management
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
update menu_items set price=700 where name='Soda';
update service_areas set enabled=true where region='Geita';
select pg_temp.check(true, 'admin can edit menu and service areas');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
update menu_items set price=1;
delete from menu_items;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check((select count(*) from menu_items where price=1)=0 and (select count(*) from menu_items)>0, 'customer UPDATE/DELETE on the menu affects 0 rows (RLS)');
rollback;
\echo ALL DATABASE SECURITY CHECKS PASSED
