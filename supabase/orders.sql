-- izz store: customer orders.
-- Run once in the Supabase SQL editor, after schema.sql.
-- Visitors can only ADD an order. Only admins can read, change or delete orders.

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^IZZ-[A-Z0-9]{6}$'),
  created_at timestamptz not null default now(),
  customer_name text not null check (char_length(customer_name) between 2 and 80),
  city text not null check (char_length(city) between 2 and 80),
  address text not null check (char_length(address) between 5 and 300),
  phone text not null check (phone ~ '^\+?[0-9 ()-]{10,20}$'),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 50),
  subtotal int not null default 0 check (subtotal between 0 and 1000000),
  discount int not null default 0 check (discount between 0 and 1000000),
  total int not null check (total between 0 and 1000000),
  lang text not null default 'ar' check (lang in ('ar', 'en', 'tr')),
  status text not null default 'new' check (status in ('new', 'confirmed', 'shipped', 'done', 'cancelled')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 500),
  updated_at timestamptz not null default now()
);

-- Names, city and address in Latin letters only (Turkish letters included).
alter table public.orders drop constraint if exists orders_latin;
alter table public.orders add constraint orders_latin check (
  customer_name !~ '[^A-Za-zÀ-ÖØ-öø-ÿĀ-žçğıöşüÇĞİÖŞÜ .''-]'
  and city !~ '[^A-Za-zÀ-ÖØ-öø-ÿĀ-žçğıöşüÇĞİÖŞÜ0-9 .,''/-]'
  and address !~ '[^A-Za-zÀ-ÖØ-öø-ÿĀ-žçğıöşüÇĞİÖŞÜ0-9 .,:;''/#()\n-]'
);

create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_phone_idx on public.orders (phone, created_at desc);

alter table public.orders enable row level security;

-- Anyone may place a new order, but only with status "new" and no admin note.
drop policy if exists "orders insert" on public.orders;
create policy "orders insert" on public.orders for insert to anon, authenticated
  with check (status = 'new' and admin_note is null);

-- Only admins can see, update or delete orders.
drop policy if exists "orders read" on public.orders;
create policy "orders read" on public.orders for select to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
drop policy if exists "orders update" on public.orders;
create policy "orders update" on public.orders for update to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
drop policy if exists "orders delete" on public.orders;
create policy "orders delete" on public.orders for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

revoke all on public.orders from anon, authenticated;
grant insert on public.orders to anon, authenticated;
grant select, update, delete on public.orders to authenticated;

-- Simple spam guard: at most 5 orders per phone per hour, 30 orders per 10 minutes overall.
create or replace function public.orders_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  new.updated_at := now();
  if (select count(*) from public.orders where phone = new.phone and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'too many orders from this phone';
  end if;
  if (select count(*) from public.orders where created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'too many orders, try again shortly';
  end if;
  return new;
end $$;

drop trigger if exists orders_guard on public.orders;
create trigger orders_guard before insert on public.orders
  for each row execute function public.orders_guard();
