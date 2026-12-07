-- AlgoMate 0003: admin portal
--  * admin_users      – accounts that may open /admin (owner role). Read only by the server.
--  * premium_grants   – complimentary Pro given by an admin (some days, until a date, or lifetime).
--  * billing_events   – subscription history: Razorpay payment events and every admin change.
--  * rooms.match_wait_seconds – how long the first person waited before being matched (dashboard).
--  * is_subscribed() now also counts complimentary Pro; get_match_access() says where access comes from.
--
-- After running this file, add the owner once (not stored in the repo):
--   insert into public.admin_users (user_id, role)
--   select id, 'owner' from auth.users where lower(email) = lower('<owner email>')
--   on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner')),
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;

create table if not exists public.premium_grants (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  lifetime boolean not null default false,
  expires_at timestamptz,
  granted_by uuid references auth.users (id) on delete set null,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint premium_grants_has_end check (lifetime or expires_at is not null)
);
alter table public.premium_grants enable row level security;
revoke insert, update, delete, truncate on public.premium_grants from anon, authenticated;
drop policy if exists "users read their own grant" on public.premium_grants;
create policy "users read their own grant" on public.premium_grants
  for select to authenticated using (user_id = auth.uid());

create table if not exists public.billing_events (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  kind text not null,
  summary text not null,
  detail jsonb not null default '{}'::jsonb,
  external_id text unique,
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text,
  created_at timestamptz not null default now()
);
create index if not exists billing_events_user_idx on public.billing_events (user_id, created_at desc);
create index if not exists billing_events_created_idx on public.billing_events (created_at desc);
alter table public.billing_events enable row level security;
revoke all on public.billing_events from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Match wait time (filled by a trigger, so matchmaking itself is unchanged)
-- ---------------------------------------------------------------------------
alter table public.rooms add column if not exists match_wait_seconds int;

create or replace function public.set_match_wait()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.mode = 'match' and new.match_wait_seconds is null then
    begin
      select greatest(0, extract(epoch from now() - q.joined_at))::int
        into new.match_wait_seconds
        from public.match_queue q
       where q.user_id = new.created_by;
    exception when others then
      new.match_wait_seconds := null;
    end;
  end if;
  return new;
end $$;

drop trigger if exists rooms_match_wait on public.rooms;
create trigger rooms_match_wait
  before insert on public.rooms
  for each row execute function public.set_match_wait();

-- ---------------------------------------------------------------------------
-- Access: paid subscription OR complimentary grant
-- ---------------------------------------------------------------------------
create or replace function public.has_paid_access(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user
      and s.status in ('active', 'authenticated', 'pending', 'cancelled', 'halted', 'completed')
      and s.current_period_end is not null
      and s.current_period_end > now()
  );
$$;

create or replace function public.has_comp_access(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.premium_grants g
    where g.user_id = p_user
      and (g.lifetime or g.expires_at > now())
  );
$$;

create or replace function public.is_subscribed(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_paid_access(p_user) or public.has_comp_access(p_user);
$$;

create or replace function public.get_match_access()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_used int;
  v_sub public.subscriptions;
  v_grant public.premium_grants;
  v_paid boolean;
  v_comp boolean;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  v_used := public.matches_used(uid);
  select * into v_sub from public.subscriptions where user_id = uid;
  select * into v_grant from public.premium_grants where user_id = uid;
  v_paid := public.has_paid_access(uid);
  v_comp := public.has_comp_access(uid);
  return jsonb_build_object(
    'guest', public.is_guest(uid),
    'subscribed', v_paid or v_comp,
    'paid', v_paid,
    'comp', v_comp,
    'comp_lifetime', coalesce(v_comp and v_grant.lifetime, false),
    'comp_expires_at', case when v_comp and not v_grant.lifetime then v_grant.expires_at end,
    'used', v_used,
    'limit', public.free_match_limit(),
    'remaining', greatest(public.free_match_limit() - v_used, 0),
    'status', v_sub.status,
    'current_period_end', v_sub.current_period_end,
    'cancel_at_period_end', coalesce(v_sub.cancel_at_period_end, false)
  );
end $$;

-- ---------------------------------------------------------------------------
-- Admin read models (service role only)
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_users(
  p_search text default null,
  p_filter text default 'all',
  p_limit int default 50,
  p_offset int default 0
)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare
  v_q text := nullif(trim(coalesce(p_search, '')), '');
  v_pat text;
  v_total int;
  v_rows jsonb;
begin
  if v_q is not null then
    v_pat := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;
  with base as (
    select u.id,
           u.email::text as email,
           p.display_name,
           coalesce(u.is_anonymous, false) as is_guest,
           u.created_at,
           u.last_sign_in_at,
           u.banned_until,
           s.status as paid_status,
           s.current_period_end as paid_until,
           coalesce(s.cancel_at_period_end, false) as cancel_at_period_end,
           g.lifetime as comp_lifetime,
           g.expires_at as comp_expires_at,
           coalesce(s.status in ('active', 'authenticated', 'pending', 'cancelled', 'halted', 'completed')
                    and s.current_period_end > now(), false) as has_paid,
           coalesce(g.lifetime or g.expires_at > now(), false) as has_comp,
           exists (select 1 from public.admin_users a where a.user_id = u.id) as is_admin
      from auth.users u
      left join public.profiles p on p.id = u.id
      left join public.subscriptions s on s.user_id = u.id
      left join public.premium_grants g on g.user_id = u.id
     where u.deleted_at is null
       and (v_pat is null or u.email ilike v_pat or p.display_name ilike v_pat or u.id::text = v_q)
  ), filtered as (
    select * from base
     where case coalesce(p_filter, 'all')
       when 'pro' then has_paid or has_comp
       when 'paid' then has_paid
       when 'comp' then has_comp
       when 'free' then not has_paid and not has_comp and not is_guest
       when 'guest' then is_guest
       when 'suspended' then banned_until is not null and banned_until > now()
       else true end
  ), page as (
    select f.*, count(*) over () as total
      from filtered f
     order by f.created_at desc
     limit greatest(1, least(coalesce(p_limit, 50), 200))
    offset greatest(0, coalesce(p_offset, 0))
  )
  select coalesce(max(pg.total), 0)::int,
         coalesce(jsonb_agg((to_jsonb(pg) - 'total') || jsonb_build_object('matches_used', public.matches_used(pg.id))
                            order by pg.created_at desc), '[]'::jsonb)
    into v_total, v_rows
    from page pg;
  if v_total = 0 and coalesce(p_offset, 0) > 0 then
    select count(*)::int into v_total from (
      select 1 from auth.users u left join public.profiles p on p.id = u.id
       where u.deleted_at is null
         and (v_pat is null or u.email ilike v_pat or p.display_name ilike v_pat or u.id::text = v_q)
    ) x;
  end if;
  return jsonb_build_object('total', v_total, 'rows', v_rows);
end $$;

create or replace function public.admin_user_detail(p_user uuid)
returns jsonb language sql stable security definer set search_path = public, auth as $$
  select case when u.id is null then null else jsonb_build_object(
    'user', jsonb_build_object(
      'id', u.id,
      'email', u.email,
      'is_guest', coalesce(u.is_anonymous, false),
      'created_at', u.created_at,
      'last_sign_in_at', u.last_sign_in_at,
      'email_confirmed_at', u.email_confirmed_at,
      'banned_until', u.banned_until,
      'providers', coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb)
    ),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = u.id),
    'is_admin', exists (select 1 from public.admin_users a where a.user_id = u.id),
    'matches_used', public.matches_used(u.id),
    'free_limit', public.free_match_limit(),
    'rooms_total', (select count(*) from public.room_participants rp where rp.user_id = u.id),
    'submissions', (select count(*) from public.submissions s where s.user_id = u.id),
    'solved', (select count(distinct s.problem_slug) from public.submissions s where s.user_id = u.id and s.verdict = 'accepted'),
    'last_active', greatest(
      (select max(rp.joined_at) from public.room_participants rp where rp.user_id = u.id),
      (select max(s.created_at) from public.submissions s where s.user_id = u.id),
      u.last_sign_in_at
    ),
    'subscription', (select to_jsonb(s) from public.subscriptions s where s.user_id = u.id),
    'grant', (select to_jsonb(g) from public.premium_grants g where g.user_id = u.id),
    'has_paid', public.has_paid_access(u.id),
    'has_comp', public.has_comp_access(u.id),
    'events', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.created_at desc)
        from (select * from public.billing_events b where b.user_id = u.id order by b.created_at desc limit 200) e
    ), '[]'::jsonb)
  ) end
  from (select p_user as want) w
  left join auth.users u on u.id = w.want;
$$;

-- Dashboard numbers. Day buckets use India time.
create or replace function public.admin_overview(p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare
  v_limit int := public.free_match_limit();
  v_out jsonb;
begin
  with
  users as (select * from auth.users where deleted_at is null),
  match_counts as (
    select rp.user_id, count(*)::int as n
      from public.room_participants rp join public.rooms r on r.id = rp.room_id
     where r.mode = 'match'
     group by rp.user_id
  ),
  paid_now as (
    select s.* from public.subscriptions s
     where s.status in ('active', 'authenticated', 'pending', 'cancelled', 'halted', 'completed')
       and s.current_period_end > now()
  ),
  comp_now as (
    select g.* from public.premium_grants g where g.lifetime or g.expires_at > now()
  ),
  days as (
    select d::date as day
      from generate_series((p_from at time zone 'Asia/Kolkata')::date, ((p_to - interval '1 second') at time zone 'Asia/Kolkata')::date, interval '1 day') d
  ),
  signups_by_day as (
    select (created_at at time zone 'Asia/Kolkata')::date as day, count(*)::int as n
      from users where not coalesce(is_anonymous, false) and created_at >= p_from and created_at < p_to group by 1
  ),
  matches_by_day as (
    select (created_at at time zone 'Asia/Kolkata')::date as day, count(*)::int as n
      from public.rooms where mode = 'match' and created_at >= p_from and created_at < p_to group by 1
  )
  select jsonb_build_object(
    'users_total', (select count(*) from users),
    'accounts_total', (select count(*) from users where not coalesce(is_anonymous, false)),
    'guests_total', (select count(*) from users where coalesce(is_anonymous, false)),
    'signups', (select count(*) from users where not coalesce(is_anonymous, false) and created_at >= p_from and created_at < p_to),
    'guests_new', (select count(*) from users where coalesce(is_anonymous, false) and created_at >= p_from and created_at < p_to),
    'active_users', (select count(*) from users where last_sign_in_at >= p_from and last_sign_in_at < p_to),
    'matches', (select count(*) from public.rooms where mode = 'match' and created_at >= p_from and created_at < p_to),
    'private_rooms', (select count(*) from public.rooms where mode = 'private' and created_at >= p_from and created_at < p_to),
    'avg_wait_seconds', (select round(avg(match_wait_seconds))::int from public.rooms
                          where mode = 'match' and match_wait_seconds is not null and created_at >= p_from and created_at < p_to),
    'wait_samples', (select count(*) from public.rooms
                      where mode = 'match' and match_wait_seconds is not null and created_at >= p_from and created_at < p_to),
    'submissions', (select count(*) from public.submissions where created_at >= p_from and created_at < p_to),
    'accepted', (select count(*) from public.submissions where verdict = 'accepted' and created_at >= p_from and created_at < p_to),
    'paid_active', (select count(*) from paid_now),
    'paid_renewing', (select count(*) from paid_now where not cancel_at_period_end),
    'comp_active', (select count(*) from comp_now where not exists (select 1 from paid_now p where p.user_id = comp_now.user_id)),
    'comp_lifetime', (select count(*) from comp_now where lifetime),
    'pro_total', (select count(*) from (select user_id from paid_now union select user_id from comp_now) x),
    'cancellations', (select count(*) from public.subscriptions s
                       where s.current_period_end is not null
                         and (s.cancel_at_period_end or s.status in ('cancelled', 'completed', 'expired'))
                         and s.updated_at >= p_from and s.updated_at < p_to),
    'failed_renewals', (select count(*) from public.subscriptions s where s.status in ('halted', 'pending') and s.current_period_end is not null),
    'funnel', jsonb_build_object(
      'accounts', (select count(*) from users where not coalesce(is_anonymous, false)),
      'matched_once', (select count(*) from match_counts m join users u on u.id = m.user_id where not coalesce(u.is_anonymous, false)),
      'reached_limit', (select count(*) from match_counts m join users u on u.id = m.user_id
                         where not coalesce(u.is_anonymous, false) and m.n >= v_limit),
      'opened_checkout', (select count(*) from public.subscriptions),
      'paid', (select count(*) from public.subscriptions where current_period_end is not null)
    ),
    'series', coalesce((
      select jsonb_agg(jsonb_build_object('day', d.day, 'signups', coalesce(s.n, 0), 'matches', coalesce(m.n, 0)) order by d.day)
        from days d
        left join signups_by_day s on s.day = d.day
        left join matches_by_day m on m.day = d.day
    ), '[]'::jsonb),
    'recent_signups', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select u.id, u.email, u.created_at, p.display_name
          from users u left join public.profiles p on p.id = u.id
         where not coalesce(u.is_anonymous, false)
         order by u.created_at desc limit 8
      ) x
    ), '[]'::jsonb)
  ) into v_out;
  return v_out;
end $$;

create or replace function public.admin_service_status()
returns jsonb language sql stable security definer set search_path = public, auth as $$
  select jsonb_build_object(
    'waiting_now', (select count(*) from public.match_queue where matched_room_id is null and last_seen > now() - interval '25 seconds'),
    'rooms_last_hour', (select count(*) from public.rooms where created_at > now() - interval '1 hour'),
    'rooms_24h', (select count(*) from public.rooms where created_at > now() - interval '24 hours'),
    'matches_24h', (select count(*) from public.rooms where mode = 'match' and created_at > now() - interval '24 hours'),
    'active_rooms', (select count(distinct room_id) from (
        select room_id from public.room_docs where updated_at > now() - interval '15 minutes'
        union
        select room_id from public.messages where created_at > now() - interval '15 minutes'
      ) a),
    'submissions_24h', (select count(*) from public.submissions where created_at > now() - interval '24 hours'),
    'judge_errors_24h', (select count(*) from public.submissions where verdict = 'error' and created_at > now() - interval '24 hours'),
    'runs_1h', (select count(*) from public.run_events where created_at > now() - interval '1 hour'),
    'runs_24h', (select count(*) from public.run_events where created_at > now() - interval '24 hours'),
    'signins_24h', (select count(*) from auth.users where last_sign_in_at > now() - interval '24 hours'),
    'signups_24h', (select count(*) from auth.users where created_at > now() - interval '24 hours' and not coalesce(is_anonymous, false)),
    'db_bytes', pg_database_size(current_database()),
    'expiring_grants_7d', (select count(*) from public.premium_grants where not lifetime and expires_at > now() and expires_at < now() + interval '7 days'),
    'ending_paid_7d', (select count(*) from public.subscriptions
                        where cancel_at_period_end and current_period_end > now() and current_period_end < now() + interval '7 days')
  );
$$;

-- id -> email / name, for labelling payments and history
create or replace function public.admin_user_labels(p_ids uuid[])
returns jsonb language sql stable security definer set search_path = public, auth as $$
  select coalesce(jsonb_object_agg(u.id::text, jsonb_build_object('email', u.email, 'name', p.display_name)), '{}'::jsonb)
    from auth.users u left join public.profiles p on p.id = u.id
   where u.id = any(p_ids);
$$;

-- ---------------------------------------------------------------------------
-- Permissions: the browser can only call get_match_access()
-- ---------------------------------------------------------------------------
revoke all on function public.admin_user_labels(uuid[]) from public, anon, authenticated;
grant execute on function public.admin_user_labels(uuid[]) to service_role;
revoke all on function public.set_match_wait() from public, anon, authenticated;
revoke all on function public.has_paid_access(uuid) from public, anon, authenticated;
revoke all on function public.has_comp_access(uuid) from public, anon, authenticated;
revoke all on function public.is_subscribed(uuid) from public, anon, authenticated;
revoke all on function public.admin_list_users(text, text, int, int) from public, anon, authenticated;
revoke all on function public.admin_user_detail(uuid) from public, anon, authenticated;
revoke all on function public.admin_overview(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.admin_service_status() from public, anon, authenticated;
grant execute on function
  public.has_paid_access(uuid), public.has_comp_access(uuid), public.is_subscribed(uuid),
  public.admin_list_users(text, text, int, int), public.admin_user_detail(uuid),
  public.admin_overview(timestamptz, timestamptz), public.admin_service_status()
  to service_role;
grant execute on function public.get_match_access() to authenticated;
