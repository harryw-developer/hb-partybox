-- Player photos. Kept apart from the room state, and deleted with the room.
create table partybox.photos (
  id text primary key, room_id text not null references partybox.rooms(id) on delete cascade,
  data text not null check (length(data) <= 120000), created_at timestamptz not null default now());
create index photos_room on partybox.photos(room_id);
alter table partybox.photos enable row level security;

create or replace function public.partybox_photos(secret text, op text, args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  if not exists (select 1 from partybox.config c where c.key = 'gateway'
    and c.value->>'hash' = encode(extensions.digest(coalesce(secret,''), 'sha256'), 'hex')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  case op
  when 'add' then
    if (select count(*) from partybox.photos where room_id = args->>'room') >= 60 then return 'false'; end if;
    insert into partybox.photos(id, room_id, data) values (args->>'id', args->>'room', args->>'data'); r := 'true';
  when 'get' then
    select to_jsonb(p.data) into r from partybox.photos p join partybox.rooms m on m.id = p.room_id
      where p.id = args->>'id' and m.updated_at > now() - interval '24 hours';
  when 'keep' then
    -- Drops every photo in the room that no player uses any more.
    delete from partybox.photos where room_id = args->>'room' and created_at < now() - interval '1 minute'
      and not (args->'ids') ? id; r := 'true';
  when 'drop' then delete from partybox.photos where id = args->>'id'; r := 'true';
  when 'sweep' then delete from partybox.rooms where updated_at < now() - interval '24 hours'; r := 'true';
  else raise exception 'unknown op';
  end case;
  return r;
end $$;
revoke all on function public.partybox_photos(text, text, jsonb) from public, authenticated;
grant execute on function public.partybox_photos(text, text, jsonb) to anon;
