-- AlgoMate v2 schema
-- Replaces the old 2025 tables and helper scripts with one consistent design.
-- Run in the Supabase SQL editor (or via the Management API) on a fresh project.

-- ---------------------------------------------------------------------------
-- Reset the public schema
-- ---------------------------------------------------------------------------
drop schema if exists public cascade;
create schema public;
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on schema public to postgres, service_role;
alter default privileges in schema public grant all on tables to postgres, anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to postgres, anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to postgres, anon, authenticated, service_role;

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.short_id(len int default 10)
returns text language plpgsql volatile set search_path = public, extensions as $$
declare
  chars constant text := 'abcdefghijkmnpqrstuvwxyz23456789';
  bytes bytea := extensions.gen_random_bytes(len);
  result text := '';
begin
  for i in 0..len - 1 loop
    result := result || substr(chars, 1 + (get_byte(bytes, i) % length(chars)), 1);
  end loop;
  return result;
end $$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles are readable by signed-in users" on public.profiles
  for select to authenticated using (true);
create policy "users update their own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Guest-' || substr(replace(new.id::text, '-', ''), 1, 5)
  );
  insert into public.profiles (id, display_name) values (new.id, left(v_name, 40))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profiles for users that signed up before this migration
insert into public.profiles (id, display_name)
select u.id, left(coalesce(nullif(split_part(coalesce(u.email, ''), '@', 1), ''), 'Coder'), 40)
from auth.users u
on conflict (id) do nothing;

create or replace function public.ensure_profile(p_display_name text default null)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_name text := nullif(left(trim(coalesce(p_display_name, '')), 40), '');
  v public.profiles;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  insert into public.profiles (id, display_name)
  values (uid, coalesce(v_name, 'Guest-' || substr(replace(uid::text, '-', ''), 1, 5)))
  on conflict (id) do update
    set display_name = coalesce(v_name, public.profiles.display_name),
        updated_at = case when v_name is null then public.profiles.updated_at else now() end
  returning * into v;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Problems (metadata only; statements and tests ship with the app)
-- ---------------------------------------------------------------------------
create table public.problems (
  slug text primary key,
  title text not null,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  topics text[] not null default '{}',
  position int not null default 0
);
create index problems_difficulty_idx on public.problems (difficulty);
alter table public.problems enable row level security;
create policy "problems are public" on public.problems for select using (true);

-- ---------------------------------------------------------------------------
-- Rooms
-- ---------------------------------------------------------------------------
create table public.rooms (
  id text primary key default public.short_id(10),
  mode text not null default 'private' check (mode in ('match', 'private')),
  problem_slug text not null references public.problems (slug) on update cascade,
  language text not null default 'python'
    check (language in ('python', 'javascript', 'typescript', 'cpp', 'java')),
  created_by uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index rooms_created_by_idx on public.rooms (created_by);

create table public.room_participants (
  room_id text not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index room_participants_user_idx on public.room_participants (user_id, joined_at desc);

create or replace function public.is_room_member(p_room_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.room_participants
    where room_id = p_room_id and user_id = auth.uid()
  );
$$;

alter table public.rooms enable row level security;
create policy "members can read their rooms" on public.rooms
  for select to authenticated using (public.is_room_member(id));

alter table public.room_participants enable row level security;
create policy "members can read room participants" on public.room_participants
  for select to authenticated using (public.is_room_member(room_id));

-- Shared editor state (Yjs document, base64) so code survives reloads
create table public.room_docs (
  room_id text primary key references public.rooms (id) on delete cascade,
  state text not null check (char_length(state) < 3000000),
  updated_at timestamptz not null default now()
);
alter table public.room_docs enable row level security;
create policy "members read room doc" on public.room_docs
  for select to authenticated using (public.is_room_member(room_id));
create policy "members create room doc" on public.room_docs
  for insert to authenticated with check (public.is_room_member(room_id));
create policy "members update room doc" on public.room_docs
  for update to authenticated using (public.is_room_member(room_id)) with check (public.is_room_member(room_id));

-- ---------------------------------------------------------------------------
-- Chat
-- ---------------------------------------------------------------------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id text not null references public.rooms (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_room_idx on public.messages (room_id, created_at);
alter table public.messages enable row level security;
create policy "members read messages" on public.messages
  for select to authenticated using (public.is_room_member(room_id));
create policy "members send messages" on public.messages
  for insert to authenticated with check (user_id = auth.uid() and public.is_room_member(room_id));

-- ---------------------------------------------------------------------------
-- Matchmaking queue (all writes go through match_heartbeat / leave_match)
-- ---------------------------------------------------------------------------
create table public.match_queue (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  difficulty text not null default 'any' check (difficulty in ('any', 'easy', 'medium', 'hard')),
  language text not null default 'python',
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  matched_room_id text references public.rooms (id) on delete set null
);
alter table public.match_queue enable row level security;
create policy "users read their own queue entry" on public.match_queue
  for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Submissions (written only by the server judge with the service role)
-- ---------------------------------------------------------------------------
create table public.submissions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  problem_slug text not null references public.problems (slug) on update cascade on delete cascade,
  room_id text references public.rooms (id) on delete set null,
  language text not null,
  verdict text not null
    check (verdict in ('accepted', 'wrong_answer', 'runtime_error', 'compile_error', 'time_limit', 'error')),
  passed int not null default 0,
  total int not null default 0,
  runtime_ms int,
  code text not null check (char_length(code) <= 100000),
  created_at timestamptz not null default now()
);
create index submissions_user_idx on public.submissions (user_id, created_at desc);
create index submissions_room_idx on public.submissions (room_id, created_at desc);
alter table public.submissions enable row level security;
create policy "users read own and room submissions" on public.submissions
  for select to authenticated
  using (user_id = auth.uid() or (room_id is not null and public.is_room_member(room_id)));

-- Rate limiting for the code runner (server only)
create table public.run_events (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  created_at timestamptz not null default now()
);
create index run_events_user_idx on public.run_events (user_id, created_at desc);
create index run_events_created_idx on public.run_events (created_at);
alter table public.run_events enable row level security;

create or replace function public.consume_run_quota(p_user uuid, p_limit int default 15, p_window_seconds int default 60)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from public.run_events where created_at < now() - interval '1 hour';
  select count(*) into n from public.run_events
   where user_id = p_user and created_at > now() - make_interval(secs => p_window_seconds);
  if n >= p_limit then return false; end if;
  insert into public.run_events (user_id) values (p_user);
  return true;
end $$;
revoke execute on function public.consume_run_quota(uuid, int, int) from public, anon, authenticated;
grant execute on function public.consume_run_quota(uuid, int, int) to service_role;

-- ---------------------------------------------------------------------------
-- Room functions
-- ---------------------------------------------------------------------------
create or replace function public.create_room(p_problem_slug text, p_language text default 'python')
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_id text;
  v_lang text := coalesce(p_language, 'python');
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if v_lang not in ('python', 'javascript', 'typescript', 'cpp', 'java') then v_lang := 'python'; end if;
  if p_problem_slug is null then
    select slug into p_problem_slug from public.problems order by random() limit 1;
  end if;
  if not exists (select 1 from public.problems where slug = p_problem_slug) then
    raise exception 'problem_not_found';
  end if;
  perform public.ensure_profile(null);
  loop
    v_id := public.short_id(10);
    begin
      insert into public.rooms (id, mode, problem_slug, language, created_by)
      values (v_id, 'private', p_problem_slug, v_lang, uid);
      exit;
    exception when unique_violation then
      -- extremely unlikely id collision: try again
    end;
  end loop;
  insert into public.room_participants (room_id, user_id) values (v_id, uid);
  return v_id;
end $$;

create or replace function public.join_room(p_room_id text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  r public.rooms;
  n int;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into r from public.rooms where id = p_room_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if exists (select 1 from public.room_participants where room_id = p_room_id and user_id = uid) then
    return jsonb_build_object('ok', true, 'room_id', r.id);
  end if;
  if r.status <> 'active' then return jsonb_build_object('ok', false, 'error', 'ended'); end if;
  select count(*) into n from public.room_participants where room_id = p_room_id;
  if n >= 2 then return jsonb_build_object('ok', false, 'error', 'full'); end if;
  perform public.ensure_profile(null);
  insert into public.room_participants (room_id, user_id) values (p_room_id, uid);
  return jsonb_build_object('ok', true, 'room_id', r.id);
end $$;

create or replace function public.set_room_problem(p_room_id text, p_problem_slug text default null, p_difficulty text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_slug text := p_problem_slug;
begin
  if not public.is_room_member(p_room_id) then raise exception 'not_member'; end if;
  if v_slug is null then
    select slug into v_slug from public.problems
     where (p_difficulty is null or p_difficulty = 'any' or difficulty = p_difficulty)
       and slug <> (select problem_slug from public.rooms where id = p_room_id)
     order by random() limit 1;
  end if;
  if v_slug is null or not exists (select 1 from public.problems where slug = v_slug) then
    raise exception 'problem_not_found';
  end if;
  update public.rooms set problem_slug = v_slug, updated_at = now() where id = p_room_id;
  return v_slug;
end $$;

create or replace function public.end_room(p_room_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_room_member(p_room_id) then raise exception 'not_member'; end if;
  update public.rooms set status = 'ended', updated_at = now() where id = p_room_id;
end $$;

-- ---------------------------------------------------------------------------
-- Matchmaking: one serialized, atomic step. Clients call it every few seconds
-- while searching; it either pairs them with the oldest compatible waiter or
-- keeps them in the queue.
-- ---------------------------------------------------------------------------
create or replace function public.match_heartbeat(p_difficulty text default 'any', p_language text default 'python')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  me public.match_queue;
  partner public.match_queue;
  v_diff text;
  v_slug text;
  v_room text;
  v_lang text := coalesce(p_language, 'python');
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_difficulty is null or p_difficulty not in ('any', 'easy', 'medium', 'hard') then p_difficulty := 'any'; end if;
  if v_lang not in ('python', 'javascript', 'typescript', 'cpp', 'java') then v_lang := 'python'; end if;

  perform pg_advisory_xact_lock(hashtext('algomate_matchmaking'));
  perform public.ensure_profile(null);

  -- Someone already paired us
  select * into me from public.match_queue where user_id = uid;
  if found and me.matched_room_id is not null then
    delete from public.match_queue where user_id = uid;
    return jsonb_build_object('status', 'matched', 'room_id', me.matched_room_id);
  end if;

  -- Drop people who closed the tab (no heartbeat for 25s) and old leftovers
  delete from public.match_queue where matched_room_id is null and last_seen < now() - interval '25 seconds';
  delete from public.match_queue where matched_room_id is not null and last_seen < now() - interval '10 minutes';

  select * into partner from public.match_queue q
   where q.user_id <> uid
     and q.matched_room_id is null
     and (q.difficulty = p_difficulty or q.difficulty = 'any' or p_difficulty = 'any')
   order by q.joined_at
   limit 1;

  if found then
    v_diff := case
      when p_difficulty <> 'any' then p_difficulty
      when partner.difficulty <> 'any' then partner.difficulty
      else null end;
    select slug into v_slug from public.problems
     where v_diff is null or difficulty = v_diff
     order by random() limit 1;
    if v_slug is null then raise exception 'no_problems'; end if;
    loop
      v_room := public.short_id(10);
      begin
        insert into public.rooms (id, mode, problem_slug, language, created_by)
        values (v_room, 'match', v_slug, partner.language, partner.user_id);
        exit;
      exception when unique_violation then
      end;
    end loop;
    insert into public.room_participants (room_id, user_id) values (v_room, partner.user_id), (v_room, uid);
    update public.match_queue set matched_room_id = v_room, last_seen = now() where user_id = partner.user_id;
    delete from public.match_queue where user_id = uid;
    return jsonb_build_object('status', 'matched', 'room_id', v_room);
  end if;

  insert into public.match_queue (user_id, difficulty, language, joined_at, last_seen)
  values (uid, p_difficulty, v_lang, now(), now())
  on conflict (user_id) do update
    set difficulty = excluded.difficulty, language = excluded.language, last_seen = now();

  return jsonb_build_object(
    'status', 'waiting',
    'waiting', (select count(*) from public.match_queue where matched_room_id is null)
  );
end $$;

create or replace function public.leave_match()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_room text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  perform pg_advisory_xact_lock(hashtext('algomate_matchmaking'));
  select matched_room_id into v_room from public.match_queue where user_id = uid;
  delete from public.match_queue where user_id = uid;
  if v_room is not null then
    return jsonb_build_object('status', 'matched', 'room_id', v_room);
  end if;
  return jsonb_build_object('status', 'left');
end $$;

create or replace function public.queue_size()
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.match_queue
   where matched_room_id is null and last_seen > now() - interval '25 seconds';
$$;

-- ---------------------------------------------------------------------------
-- Stats
-- ---------------------------------------------------------------------------
create or replace function public.get_my_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  with solved as (
    select distinct s.problem_slug, p.difficulty
    from public.submissions s join public.problems p on p.slug = s.problem_slug
    where s.user_id = auth.uid() and s.verdict = 'accepted'
  )
  select jsonb_build_object(
    'solved', (select count(*) from solved),
    'solved_easy', (select count(*) from solved where difficulty = 'easy'),
    'solved_medium', (select count(*) from solved where difficulty = 'medium'),
    'solved_hard', (select count(*) from solved where difficulty = 'hard'),
    'submissions', (select count(*) from public.submissions where user_id = auth.uid()),
    'accepted', (select count(*) from public.submissions where user_id = auth.uid() and verdict = 'accepted'),
    'sessions', (select count(*) from public.room_participants where user_id = auth.uid()),
    'partners', (
      select count(distinct b.user_id)
      from public.room_participants a
      join public.room_participants b on b.room_id = a.room_id and b.user_id <> a.user_id
      where a.user_id = auth.uid()
    )
  );
$$;

-- Trigger functions must not be callable through the API
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;
alter publication supabase_realtime add table public.match_queue, public.rooms;

-- Private room channels ("room:<id>"): only members may join, send and receive
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'realtime' and table_name = 'messages') then
    execute 'drop policy if exists "algomate members receive" on realtime.messages';
    execute 'drop policy if exists "algomate members send" on realtime.messages';
    execute $p$
      create policy "algomate members receive" on realtime.messages
        for select to authenticated
        using (
          realtime.messages.extension in ('broadcast', 'presence')
          and (select realtime.topic()) like 'room:%'
          and public.is_room_member(split_part((select realtime.topic()), ':', 2))
        )
    $p$;
    execute $p$
      create policy "algomate members send" on realtime.messages
        for insert to authenticated
        with check (
          realtime.messages.extension in ('broadcast', 'presence')
          and (select realtime.topic()) like 'room:%'
          and public.is_room_member(split_part((select realtime.topic()), ':', 2))
        )
    $p$;
  end if;
end $$;
