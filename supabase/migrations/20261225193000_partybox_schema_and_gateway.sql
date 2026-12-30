-- HB Partybox. Everything lives in its own schema; one gateway function is exposed.
create schema if not exists partybox;
revoke all on schema partybox from public, anon, authenticated;

create table partybox.config (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
create table partybox.sessions (hash text primary key, created_at timestamptz not null default now(), expires_at timestamptz not null);
create table partybox.rooms (
  id text primary key, code text not null unique, v bigint not null default 1,
  topic text not null, state jsonb not null, history jsonb not null default '[]',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table partybox.docs (id text primary key, kind text not null check (kind in ('card','playlist')), data jsonb not null, updated_at timestamptz not null default now());
create index docs_kind on partybox.docs(kind, updated_at desc);
create table partybox.rate (key text primary key, started timestamptz not null default now(), n int not null default 1);

alter table partybox.config enable row level security;
alter table partybox.sessions enable row level security;
alter table partybox.rooms enable row level security;
alter table partybox.docs enable row level security;
alter table partybox.rate enable row level security;

create or replace function public.partybox_gateway(secret text, op text, args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; ver bigint; tp text; cnt int;
begin
  if not exists (select 1 from partybox.config c where c.key = 'gateway'
    and c.value->>'hash' = encode(extensions.digest(coalesce(secret,''), 'sha256'), 'hex')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  case op
  when 'config_get' then
    select value into r from partybox.config where key = args->>'key' and key <> 'gateway';
  when 'config_set' then
    if args->>'key' = 'gateway' then raise exception 'forbidden'; end if;
    insert into partybox.config(key, value) values (args->>'key', args->'value')
      on conflict (key) do update set value = excluded.value, updated_at = now();
    r := 'true';
  when 'config_del' then
    delete from partybox.config where key = args->>'key' and key <> 'gateway'; r := 'true';
  when 'session_add' then
    delete from partybox.sessions where expires_at < now();
    insert into partybox.sessions(hash, expires_at) values (args->>'hash', now() + interval '30 days'); r := 'true';
  when 'session_ok' then
    r := to_jsonb(exists(select 1 from partybox.sessions where hash = args->>'hash' and expires_at > now()));
  when 'session_del' then
    delete from partybox.sessions where hash = args->>'hash' or (args->>'all')::boolean; r := 'true';
  when 'rate' then
    insert into partybox.rate as x (key) values (args->>'key')
      on conflict (key) do update set
        n = case when x.started < now() - make_interval(secs => (args->>'secs')::int) then 1 else x.n + 1 end,
        started = case when x.started < now() - make_interval(secs => (args->>'secs')::int) then now() else x.started end
      returning n into cnt;
    r := to_jsonb(cnt <= (args->>'max')::int);
  when 'room_add' then
    -- Rooms (and any Google review text inside them) are temporary by design.
    delete from partybox.rooms where updated_at < now() - interval '24 hours';
    delete from partybox.rate where started < now() - interval '1 day';
    insert into partybox.rooms(id, code, topic, state) values (args->>'id', args->>'code', args->>'topic', args->'state')
      on conflict do nothing;
    r := to_jsonb(found);
  when 'room_get' then
    select jsonb_build_object('id', id, 'v', v, 'state', state) into r from partybox.rooms
      where (id = args->>'id' or code = args->>'code') and updated_at > now() - interval '24 hours';
  when 'room_prev' then
    select history->0 into r from partybox.rooms where id = args->>'id';
  when 'room_list' then
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'code', code, 'title', state->>'title', 'stage', state->>'stage',
      'players', (select count(*) from jsonb_object_keys(state->'players')), 'updated', updated_at) order by updated_at desc), '[]')
      into r from partybox.rooms where updated_at > now() - interval '24 hours';
  when 'room_del' then
    delete from partybox.rooms where id = args->>'id' returning topic into tp;
    if tp is not null then perform realtime.send('{"gone":true}'::jsonb, 'v', tp, false); end if;
    r := 'true';
  when 'room_save' then
    update partybox.rooms set
      history = case args->>'hist'
        when 'push' then jsonb_build_array(state) || coalesce((select jsonb_agg(e order by o) from jsonb_array_elements(history) with ordinality t(e,o) where o < 12), '[]')
        when 'pop' then history - 0 else history end,
      state = args->'state', v = v + 1, updated_at = now()
      where id = args->>'id' and v = (args->>'v')::bigint returning v, topic into ver, tp;
    if ver is null then return null; end if;
    if coalesce((args->>'notify')::boolean, true) then
      perform realtime.send(jsonb_build_object('v', ver), 'v', tp, false);
    end if;
    r := to_jsonb(ver);
  when 'doc_put' then
    insert into partybox.docs(id, kind, data) values (args->>'id', args->>'kind', args->'data')
      on conflict (id) do update set data = excluded.data, updated_at = now() where partybox.docs.kind = excluded.kind;
    r := 'true';
  when 'doc_del' then
    delete from partybox.docs where id = args->>'id'; r := 'true';
  when 'doc_list' then
    select coalesce(jsonb_agg(data order by updated_at desc), '[]') into r from partybox.docs where kind = args->>'kind';
  else raise exception 'unknown op';
  end case;
  return r;
end $$;
revoke all on function public.partybox_gateway(text, text, jsonb) from public, authenticated;
grant execute on function public.partybox_gateway(text, text, jsonb) to anon;
