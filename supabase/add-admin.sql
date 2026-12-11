-- Give an existing Supabase user admin rights in the izz store.
-- 1) Create the user first: Authentication > Users > Add user > Create new user.
-- 2) Put their email below and run this in the SQL editor.
insert into public.admins (user_id)
select id from auth.users where email = lower('PUT-EMAIL-HERE')
on conflict (user_id) do nothing;

-- To remove an admin:
-- delete from public.admins where user_id = (select id from auth.users where email = lower('PUT-EMAIL-HERE'));
