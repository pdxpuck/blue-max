-- Iron & Laurel: account names and saves. Paste all of this into the SQL Editor of the Supabase project and run it.
-- It can be run again at any time: it never removes a name or a save.
-- The rule that matters: a signed-in player reaches their own rows and nobody else's. A guest reaches nothing at all.

-- A player's account name. No real name or email address is kept here.
create table if not exists public.players (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  key text generated always as (lower(regexp_replace(name, '[^[:alnum:]]', '', 'g'))) stored,  -- "Red Baron" and "red-baron" count as the same name
  created_at timestamptz not null default now(),
  constraint players_key unique (key),
  constraint players_name check (char_length(name) between 3 and 20 and char_length(lower(regexp_replace(name, '[^[:alnum:]]', '', 'g'))) >= 3
    and name ~ '^[[:alnum:]]([[:alnum:]]|[ .''_-])*[[:alnum:].]$' and name !~ '[ .''_-]{3}' and name !~* '\.(com|net|org|edu|gov|io|co|me|uk|de|fr|ca|au)$')
);

-- A player's saves, one row for each kind. rev goes up by one with every save, so one device can't wipe out what another just saved.
create table if not exists public.saves (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slot text not null,
  data text not null,
  rev integer not null default 1,
  device text not null default '',
  saved_at timestamptz not null default now(),
  primary key (owner, slot),
  constraint saves_slot check (slot in ('campaign', 'fight', 'battles')),
  constraint saves_size check (octet_length(data) <= 700000 and char_length(device) <= 40)
);

alter table public.players enable row level security;
alter table public.saves enable row level security;
revoke all on public.players, public.saves from public, anon, authenticated;
grant select, insert (name), update (name) on public.players to authenticated;
grant select, insert (slot, data, rev, device, saved_at), update (data, rev, device, saved_at), delete on public.saves to authenticated;

drop policy if exists "own name" on public.players;
create policy "own name" on public.players for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop policy if exists "own saves" on public.saves;
create policy "own saves" on public.saves for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

-- What the game asks for. These run with the player's own rights, so the rules above always apply.
create or replace function public.my_account() returns json language sql stable security invoker set search_path = '' as $$
  select json_build_object(
    'name', (select p.name from public.players p where p.id = (select auth.uid())),
    'saves', coalesce((select json_agg(json_build_object('slot', s.slot, 'rev', s.rev, 'device', s.device, 'at', s.saved_at)) from public.saves s where s.owner = (select auth.uid())), '[]'::json));
$$;

create or replace function public.get_save(which text) returns json language sql stable security invoker set search_path = '' as $$
  select json_build_object('data', s.data, 'rev', s.rev, 'device', s.device, 'at', s.saved_at) from public.saves s where s.owner = (select auth.uid()) and s.slot = which;
$$;

-- Saves over the version this device last saw. If another device saved since, nothing changes and the answer is null.
create or replace function public.put_save(which text, content text, seen integer, from_device text) returns integer language plpgsql security invoker set search_path = '' as $$
declare now_rev integer;
begin
  if seen = 0 then
    insert into public.saves (slot, data, rev, device, saved_at) values (which, content, 1, left(from_device, 40), now()) on conflict (owner, slot) do nothing returning rev into now_rev;
  else
    update public.saves set data = content, rev = rev + 1, device = left(from_device, 40), saved_at = now() where owner = (select auth.uid()) and slot = which and rev = seen returning rev into now_rev;
  end if;
  return now_rev;
end $$;

-- Takes a name, or changes it. Answers 'ok', 'taken' or 'bad'.
create or replace function public.choose_name(wanted text) returns text language plpgsql security invoker set search_path = '' as $$
declare clean text := btrim(regexp_replace(wanted, '\s+', ' ', 'g'));
begin
  update public.players set name = clean where id = (select auth.uid());
  if not found then insert into public.players (name) values (clean); end if;
  return 'ok';
exception when unique_violation then return 'taken'; when check_violation then return 'bad';
end $$;

-- Deletes the player's own account, with their name and every save. This one needs extra rights, so it takes no input at all.
create or replace function public.delete_my_account() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid()) and (select auth.uid()) is not null;
$$;

revoke all on function public.my_account(), public.get_save(text), public.put_save(text, text, integer, text), public.choose_name(text), public.delete_my_account() from public, anon;
grant execute on function public.my_account(), public.get_save(text), public.put_save(text, text, integer, text), public.choose_name(text), public.delete_my_account() to authenticated;
notify pgrst, 'reload schema';

select 'Iron & Laurel is ready' as result;
