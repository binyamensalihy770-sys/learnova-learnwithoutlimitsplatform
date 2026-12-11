
create or replace function public.link_legacy_user(_uid uuid, _email text)
returns void language plpgsql security definer set search_path = public as $$
declare l legacy_user_imports; r public.app_role;
begin
  select * into l from legacy_user_imports where lower(email) = lower(trim(_email)) and linked_user_id is null;
  if not found then return; end if;
  insert into profiles(id, given_name, family_name) values (_uid, l.given_name, l.family_name)
    on conflict (id) do update set given_name = excluded.given_name, family_name = excluded.family_name;
  foreach r in array l.roles loop
    insert into user_roles(user_id, role) values (_uid, r) on conflict do nothing;
  end loop;
  update legacy_user_imports set linked_user_id = _uid, linked_at = now() where original_user_id = l.original_user_id;
end $$;
revoke execute on function public.link_legacy_user(uuid, text) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, given_name, family_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'given_name',''), coalesce(new.raw_user_meta_data->>'family_name',''))
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'student') on conflict do nothing;
  return new;
end $$;
