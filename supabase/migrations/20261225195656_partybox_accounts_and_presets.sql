-- Host accounts: an invite code creates a username and password; after that people just sign in.
create table partybox.users (
  id uuid primary key default gen_random_uuid(), username text not null unique check (username ~ '^[a-z0-9._-]{3,20}$'),
  salt text not null, hash text not null, role text not null default 'host' check (role in ('owner','host')),
  created_at timestamptz not null default now(), last_seen timestamptz);
create table partybox.invites (
  hash text primary key, label text not null default '', created_by uuid references partybox.users(id) on delete set null,
  created_at timestamptz not null default now(), expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references partybox.users(id) on delete set null, used_at timestamptz);
alter table partybox.users enable row level security;
alter table partybox.invites enable row level security;
create index invites_created_by on partybox.invites(created_by);
create index invites_used_by on partybox.invites(used_by);
alter table partybox.sessions add column user_id uuid references partybox.users(id) on delete cascade;
create index sessions_user on partybox.sessions(user_id);
alter table partybox.docs drop constraint docs_kind_check;
alter table partybox.docs add constraint docs_kind_check check (kind in ('card','playlist','preset'));

create or replace function public.partybox_accounts(secret text, op text, args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; uid uuid; first boolean;
begin
  if not exists (select 1 from partybox.config c where c.key = 'gateway'
    and c.value->>'hash' = encode(extensions.digest(coalesce(secret,''), 'sha256'), 'hex')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  case op
  when 'count' then select to_jsonb(count(*)) into r from partybox.users;
  when 'signup' then
    perform pg_advisory_xact_lock(hashtext('partybox_signup'));
    select not exists(select 1 from partybox.users) into first;
    if exists (select 1 from partybox.users where username = args->>'username') then return '{"error":"taken"}'; end if;
    if not (first and (args->>'setup')::boolean) and not exists (select 1 from partybox.invites
      where hash = args->>'invite' and used_at is null and expires_at > now()) then return '{"error":"invite"}'; end if;
    insert into partybox.users(username, salt, hash, role) values (args->>'username', args->>'salt', args->>'hash', case when first then 'owner' else 'host' end) returning id into uid;
    update partybox.invites set used_by = uid, used_at = now() where hash = args->>'invite' and used_at is null;
    r := jsonb_build_object('id', uid);
  when 'user' then select jsonb_build_object('id', id, 'salt', salt, 'hash', hash) into r from partybox.users where username = args->>'username' or id::text = args->>'id';
  when 'session_add' then
    delete from partybox.sessions where expires_at < now() or user_id is null;
    insert into partybox.sessions(hash, user_id, expires_at) values (args->>'hash', (args->>'id')::uuid, now() + interval '30 days');
    update partybox.users set last_seen = now() where id = (args->>'id')::uuid; r := 'true';
  when 'session_user' then
    select jsonb_build_object('id', u.id, 'username', u.username, 'role', u.role) into r from partybox.sessions s join partybox.users u on u.id = s.user_id
      where s.hash = args->>'hash' and s.expires_at > now();
  when 'set_pass' then
    update partybox.users set salt = args->>'salt', hash = args->>'hash' where id = (args->>'id')::uuid;
    delete from partybox.sessions where user_id = (args->>'id')::uuid; r := 'true';
  when 'users' then select coalesce(jsonb_agg(jsonb_build_object('id', id, 'username', username, 'role', role, 'seen', last_seen) order by created_at), '[]') into r from partybox.users;
  when 'user_del' then delete from partybox.users where id = (args->>'id')::uuid and role <> 'owner'; r := to_jsonb(found);
  when 'invite_add' then
    delete from partybox.invites where expires_at < now() - interval '30 days';
    insert into partybox.invites(hash, label, created_by) values (args->>'hash', args->>'label', (args->>'by')::uuid); r := 'true';
  when 'invites' then select coalesce(jsonb_agg(jsonb_build_object('id', left(hash, 16), 'label', label, 'expires', expires_at) order by created_at desc), '[]') into r from partybox.invites where used_at is null and expires_at > now();
  when 'invite_del' then delete from partybox.invites where left(hash, 16) = args->>'id' and used_at is null; r := 'true';
  else raise exception 'unknown op';
  end case;
  return r;
end $$;
revoke all on function public.partybox_accounts(text, text, jsonb) from public, authenticated;
grant execute on function public.partybox_accounts(text, text, jsonb) to anon;
