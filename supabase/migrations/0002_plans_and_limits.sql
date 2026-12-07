-- AlgoMate 0002: subscriptions and matchmaking limits
--  * Guests (anonymous accounts) cannot use matchmaking.
--  * Accounts get FREE_MATCH_LIMIT free matches; after that an active subscription is needed.
--  * Subscriptions are written only by the server (service role) after Razorpay confirms payment.

-- ---------------------------------------------------------------------------
-- Subscriptions
-- ---------------------------------------------------------------------------
create table if not exists public.subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  provider text not null default 'razorpay',
  provider_subscription_id text unique,
  plan text not null default 'pro_monthly',
  -- Razorpay states: created, authenticated, active, pending, halted, cancelled, completed, expired
  status text not null default 'created',
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
drop policy if exists "users read their own subscription" on public.subscriptions;
create policy "users read their own subscription" on public.subscriptions
  for select to authenticated using (user_id = auth.uid());

create or replace function public.free_match_limit()
returns int language sql immutable as $$ select 7 $$;

create or replace function public.is_guest(p_user uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select coalesce((select u.is_anonymous from auth.users u where u.id = p_user), true);
$$;

-- Paid access lasts until the end of the period that was paid for, even after a cancel.
create or replace function public.is_subscribed(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user
      and s.status in ('active', 'authenticated', 'pending', 'cancelled', 'halted', 'completed')
      and s.current_period_end is not null
      and s.current_period_end > now()
  );
$$;

create or replace function public.matches_used(p_user uuid)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int
  from public.room_participants rp
  join public.rooms r on r.id = rp.room_id
  where rp.user_id = p_user and r.mode = 'match';
$$;

-- What the match page and dashboard show
create or replace function public.get_match_access()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_used int;
  v_sub public.subscriptions;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  v_used := public.matches_used(uid);
  select * into v_sub from public.subscriptions where user_id = uid;
  return jsonb_build_object(
    'guest', public.is_guest(uid),
    'subscribed', public.is_subscribed(uid),
    'used', v_used,
    'limit', public.free_match_limit(),
    'remaining', greatest(public.free_match_limit() - v_used, 0),
    'status', v_sub.status,
    'current_period_end', v_sub.current_period_end,
    'cancel_at_period_end', coalesce(v_sub.cancel_at_period_end, false)
  );
end $$;

-- ---------------------------------------------------------------------------
-- Matchmaking with access checks (same pairing logic as 0001)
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
  v_used int;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_difficulty is null or p_difficulty not in ('any', 'easy', 'medium', 'hard') then p_difficulty := 'any'; end if;
  if v_lang not in ('python', 'javascript', 'typescript', 'cpp', 'java') then v_lang := 'python'; end if;

  perform pg_advisory_xact_lock(hashtext('algomate_matchmaking'));

  -- Someone already paired us (checked first so a match made a moment ago is never lost)
  select * into me from public.match_queue where user_id = uid;
  if found and me.matched_room_id is not null then
    delete from public.match_queue where user_id = uid;
    return jsonb_build_object('status', 'matched', 'room_id', me.matched_room_id);
  end if;

  -- Access rules
  if public.is_guest(uid) then
    delete from public.match_queue where user_id = uid;
    return jsonb_build_object('status', 'guest');
  end if;
  if not public.is_subscribed(uid) then
    v_used := public.matches_used(uid);
    if v_used >= public.free_match_limit() then
      delete from public.match_queue where user_id = uid;
      return jsonb_build_object('status', 'limit', 'used', v_used, 'limit', public.free_match_limit());
    end if;
  end if;

  perform public.ensure_profile(null);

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

-- Only the server may change subscriptions
-- (internal helpers take any user id, so they are not callable from the browser)
revoke all on function public.is_guest(uuid) from public, anon, authenticated;
revoke all on function public.is_subscribed(uuid) from public, anon, authenticated;
revoke all on function public.matches_used(uuid) from public, anon, authenticated;
grant execute on function public.is_guest(uuid), public.is_subscribed(uuid), public.matches_used(uuid) to service_role;
grant execute on function public.get_match_access() to authenticated;
