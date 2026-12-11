
create table public.legacy_user_imports (
  original_user_id uuid primary key,
  email text not null unique,
  given_name text not null default '',
  family_name text not null default '',
  roles public.app_role[] not null default '{student}',
  linked_user_id uuid,
  linked_at timestamptz,
  created_at timestamptz not null default now()
);
grant all on public.legacy_user_imports to service_role;
alter table public.legacy_user_imports enable row level security;

create or replace function public.link_legacy_user(_uid uuid, _email text)
returns void language plpgsql security definer set search_path = public as $$
declare l legacy_user_imports; r public.app_role;
begin
  select * into l from legacy_user_imports where lower(email) = lower(trim(_email)) and linked_user_id is null;
  if not found then return; end if;
  update profiles set given_name = l.given_name, family_name = l.family_name where id = _uid;
  foreach r in array l.roles loop
    insert into user_roles(user_id, role) values (_uid, r) on conflict do nothing;
  end loop;
  update legacy_user_imports set linked_user_id = _uid, linked_at = now() where original_user_id = l.original_user_id;
end $$;
revoke execute on function public.link_legacy_user(uuid, text) from public, anon, authenticated;

create or replace function public.handle_user_confirmed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and (tg_op = 'INSERT' or old.email_confirmed_at is null) then
    perform public.link_legacy_user(new.id, new.email);
  end if;
  return new;
end $$;
create trigger on_auth_user_confirmed_insert after insert on auth.users for each row execute function public.handle_user_confirmed();
create trigger on_auth_user_confirmed_update after update of email_confirmed_at on auth.users for each row execute function public.handle_user_confirmed();
