-- Apply after 0008. Direct profile reads are self-only; group directory reads
-- go through a restricted view that masks birthdays without consent.
drop policy if exists "group directory profiles" on public.profiles;

create or replace function public.is_active_group_member(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.group_memberships m
    join auth.users u on u.id = m.user_id
    where m.group_id = target and m.user_id = (select auth.uid())
      and m.status = 'active' and u.email_confirmed_at is not null)
$$;
revoke all on function public.is_active_group_member(uuid) from public, anon;
grant execute on function public.is_active_group_member(uuid) to authenticated;

drop policy if exists "read own groups" on public.groups;
create policy "read own groups" on public.groups for select to authenticated
  using (public.is_active_group_member(id));

create view public.studio_profiles with (security_barrier = true) as
select p.user_id, p.display_name, p.nickname, p.biography,
       p.favourite_memory, p.personal_quote, p.avatar_path, p.cover_path,
       p.birthday_visible,
       case when p.user_id = (select auth.uid()) or p.birthday_visible
            then p.birthday else null end as birthday
from public.profiles p
where (select auth.uid()) is not null
  and exists (
    select 1 from public.group_memberships target
    join public.group_memberships viewer on viewer.group_id = target.group_id
    where target.user_id = p.user_id and target.status = 'active'
      and viewer.user_id = (select auth.uid()) and viewer.status = 'active'
      and exists(select 1 from auth.users u where u.id = viewer.user_id and u.email_confirmed_at is not null)
  );
revoke all on public.studio_profiles from public, anon;
grant select on public.studio_profiles to authenticated;

-- Exclude a deleted or revoked member from access to the directory view even
-- when they still have an unexpired Supabase session.
create index if not exists memberships_active_group_idx
  on public.group_memberships(group_id, user_id) where status = 'active';

-- Search and scheduled dispatch use these indexes as groups grow.
create index if not exists capsules_due_idx
  on public.time_capsules(group_id, opens_at) where status = 'sealed';
create index if not exists milestones_due_idx
  on public.friendship_milestones(group_id, occurs_on);
create index if not exists recaps_recent_public_idx
  on public.yearly_recaps(group_id, published_at) where published_at is not null;

-- Atomic, server-only fixed-window limiter. Keys are SHA-256 digests generated
-- by the server; no raw email or IP address is stored here.
create table public.request_limits (
  scope text not null,
  identity_hash text not null check (identity_hash ~ '^[a-f0-9]{64}$'),
  window_start timestamptz not null default now(),
  hits integer not null default 0,
  primary key (scope, identity_hash)
);
alter table public.request_limits enable row level security;
revoke all on public.request_limits from public, anon, authenticated;

create function public.consume_request_limit(
  target_scope text, target_hash text, max_hits integer, window_seconds integer
) returns boolean language plpgsql security definer set search_path = '' as $$
declare current_hits integer;
begin
  if target_scope !~ '^[a-z_]{1,48}$' or target_hash !~ '^[a-f0-9]{64}$'
     or max_hits not between 1 and 1000 or window_seconds not between 1 and 86400 then
    raise exception 'Invalid rate limit';
  end if;
  insert into public.request_limits(scope, identity_hash, window_start, hits)
    values (target_scope, target_hash, now(), 1)
    on conflict (scope, identity_hash) do update
    set window_start = case when public.request_limits.window_start <= now() - (window_seconds * interval '1 second')
                            then now() else public.request_limits.window_start end,
        hits = case when public.request_limits.window_start <= now() - (window_seconds * interval '1 second')
                    then 1 else public.request_limits.hits + 1 end
    returning hits into current_hits;
  return current_hits <= max_hits;
end;
$$;
revoke all on function public.consume_request_limit(text,text,integer,integer) from public, anon, authenticated;
grant execute on function public.consume_request_limit(text,text,integer,integer) to service_role;

-- Album deletion requires the guarded server action, which verifies ownership
-- and the typed title before using the service client.
drop policy if exists "creator deletes memories" on public.memories;
create function public.guard_memory_deletion() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select auth.role()) <> 'service_role' then
    raise exception 'Use the guarded album deletion workflow';
  end if;
  return old;
end;
$$;
create trigger guard_memory_deletion_before_delete before delete on public.memories
  for each row execute function public.guard_memory_deletion();

-- A recipient may acknowledge a notification, but cannot rewrite its content,
-- target or actor through PostgREST.
revoke update on public.studio_notifications from authenticated;
grant update(read_at) on public.studio_notifications to authenticated;

-- Redeeming an invitation cannot silently demote an existing active owner.
create or replace function public.accept_existing_invitation(raw_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare invite public.invitations%rowtype;
declare recipient_email text;
begin
  if (select auth.uid()) is null or raw_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid invitation'; end if;
  select email into recipient_email from auth.users where id = (select auth.uid()) and email_confirmed_at is not null;
  if recipient_email is null then raise exception 'Verified account required'; end if;
  select * into invite from public.invitations where token_hash = encode(extensions.digest(raw_token,'sha256'),'hex')
    and email = lower(recipient_email) and status = 'pending' and expires_at > now() for update;
  if not found then raise exception 'Invitation expired or unavailable'; end if;
  insert into public.group_memberships(group_id,user_id,role,status)
    values(invite.group_id,(select auth.uid()),'member','active')
    on conflict (group_id,user_id) do update set status='active',
      role=case when public.group_memberships.status='active' then public.group_memberships.role else 'member' end;
  insert into public.profiles(user_id) values((select auth.uid())) on conflict do nothing;
  update public.invitations set status='accepted',accepted_by=(select auth.uid()),accepted_at=now() where id=invite.id;
  return invite.group_id;
end;
$$;
revoke all on function public.accept_existing_invitation(text) from public, anon;
grant execute on function public.accept_existing_invitation(text) to authenticated;
