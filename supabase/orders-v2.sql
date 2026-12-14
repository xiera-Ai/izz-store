-- izz store: orders update 2. Run once in the Supabase SQL editor, after orders.sql.
-- 1) Province (il) and district (ilçe) picked from lists at checkout.
-- 2) "My orders": a customer can see only orders whose number is saved on their
--    device (or typed by them) AND whose phone number matches. Nothing else is readable.

alter table public.orders add column if not exists province text;
alter table public.orders add column if not exists district text;

alter table public.orders drop constraint if exists orders_place;
alter table public.orders add constraint orders_place check (
  (province is null or (char_length(province) between 2 and 40 and province !~ '[^A-Za-zçğıöşüÇĞİÖŞÜâîûÂÎÛ .''-]'))
  and (district is null or (char_length(district) between 2 and 60 and district !~ '[^A-Za-z0-9çğıöşüÇĞİÖŞÜâîûÂÎÛ .''-]'))
);

-- Customer order lookup. Returns only safe fields, never the address.
create or replace function public.my_orders(p_codes text[], p_phone text)
returns table (code text, created_at timestamptz, status text, items jsonb, subtotal int, discount int, total int, province text, district text)
language sql stable security definer set search_path = public as $$
  select o.code, o.created_at, o.status, o.items, o.subtotal, o.discount, o.total, o.province, o.district
  from public.orders o
  where cardinality(p_codes) between 1 and 30
    and char_length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 10
    and o.code = any (p_codes)
    and right(regexp_replace(o.phone, '\D', '', 'g'), 10) = right(regexp_replace(p_phone, '\D', '', 'g'), 10)
  order by o.created_at desc
  limit 30;
$$;

revoke all on function public.my_orders(text[], text) from public;
grant execute on function public.my_orders(text[], text) to anon, authenticated;
revoke all on function public.orders_guard() from public, anon, authenticated;
