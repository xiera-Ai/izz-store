-- izz store: products, settings and admin access.
-- Run once in the Supabase SQL editor.

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  data jsonb not null,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.admins enable row level security;
alter table public.products enable row level security;
alter table public.settings enable row level security;

-- An admin can see only their own admin row; nobody can write admins from the site.
drop policy if exists "admins read self" on public.admins;
create policy "admins read self" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

-- Everyone can read the catalogue and settings.
drop policy if exists "products read" on public.products;
create policy "products read" on public.products for select to anon, authenticated using (true);
drop policy if exists "settings read" on public.settings;
create policy "settings read" on public.settings for select to anon, authenticated using (true);

-- Only admins can change them.
drop policy if exists "products insert" on public.products;
create policy "products insert" on public.products for insert to authenticated
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
drop policy if exists "products update" on public.products;
create policy "products update" on public.products for update to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
drop policy if exists "products delete" on public.products;
create policy "products delete" on public.products for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

drop policy if exists "settings insert" on public.settings;
create policy "settings insert" on public.settings for insert to authenticated
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
drop policy if exists "settings update" on public.settings;
create policy "settings update" on public.settings for update to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

grant select on public.products, public.settings to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant insert, update on public.settings to authenticated;
grant select on public.admins to authenticated;

-- Product photos: public to view, only admins upload or replace.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "product images insert" on storage.objects;
create policy "product images insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
drop policy if exists "product images update" on storage.objects;
create policy "product images update" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (bucket_id = 'product-images' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
drop policy if exists "product images read for admins" on storage.objects;
create policy "product images read for admins" on storage.objects for select to authenticated
  using (bucket_id = 'product-images');
