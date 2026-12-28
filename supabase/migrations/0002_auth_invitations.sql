create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
alter extension pgcrypto set schema extensions;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or length(btrim(display_name)) between 1 and 80),
  nickname text check (nickname is null or length(nickname) <= 50),
  avatar_path text,
  onboarding_complete boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and length(email) <= 254),
  token_hash text not null unique check (length(token_hash) = 64),
  status text not null default 'pending' check (status in ('pending','accepted','revoked')),
  expires_at timestamptz not null,
  invited_by uuid not null references auth.users(id),
  accepted_by uuid references auth.users(id),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index invitations_group_status_idx on public.invitations(group_id, status);
create unique index invitations_pending_email_idx on public.invitations(group_id, email) where status = 'pending';

alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
-- No direct client write to any membership or invitation table. Server actions
-- use the service credential only after verifying the caller and group role.
create policy "self profile read" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.group_memberships m where m.user_id = (select auth.uid()) and m.status = 'active'
  ));
create policy "self profile update" on public.profiles for update to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.group_memberships m where m.user_id = (select auth.uid()) and m.status = 'active'
  )) with check (user_id = (select auth.uid()));
alter table public.profiles add constraint complete_profile_has_name check (not onboarding_complete or display_name is not null);
-- Do not grant direct INSERT. The guarded auth trigger creates a profile.

-- Restrict membership reads to confirmed users. Account creation grants the
-- membership before email verification, but unverified sessions cannot use it.
drop policy "read own membership" on public.group_memberships;
create policy "read own membership" on public.group_memberships for select to authenticated
  using (user_id = (select auth.uid()));

-- The auth trigger executes in the same transaction as a new auth.users insert.
-- It locks and consumes the token, rejects uninvited registrations, and creates
-- a member/profile atomically. A failed signup rolls everything back.
create or replace function public.accept_invited_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare invite public.invitations%rowtype;
declare raw_token text;
begin
  raw_token := new.raw_user_meta_data ->> 'ourlore_invitation';
  if raw_token is null or raw_token !~ '^[a-f0-9]{64}$' then
    raise exception 'Valid invitation required';
  end if;
  select * into invite from public.invitations
    where token_hash = encode(extensions.digest(raw_token, 'sha256'), 'hex')
      and email = lower(new.email) and status = 'pending' and expires_at > now()
    for update;
  if not found then raise exception 'Invitation expired or unavailable'; end if;
  if exists (select 1 from public.group_memberships where group_id = invite.group_id and user_id = new.id) then
    raise exception 'Membership already exists';
  end if;
  insert into public.group_memberships(group_id,user_id,role,status)
    values(invite.group_id,new.id,'member','active');
  insert into public.profiles(user_id) values(new.id);
  update public.invitations set status='accepted',accepted_by=new.id,accepted_at=now() where id=invite.id;
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'ourlore_invitation' where id = new.id;
  return new;
end;
$$;
-- pgcrypto is installed in public on some projects and extensions on others.
create trigger on_ourlore_auth_user_created after insert on auth.users
  for each row execute function public.accept_invited_signup();

-- Existing confirmed users can redeem an invitation with their own session.
-- Row lock makes redemption single-use even under concurrent requests.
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
    on conflict (group_id,user_id) do update set status='active', role='member';
  insert into public.profiles(user_id) values((select auth.uid())) on conflict do nothing;
  update public.invitations set status='accepted',accepted_by=(select auth.uid()),accepted_at=now() where id=invite.id;
  return invite.group_id;
end;
$$;
revoke all on function public.accept_existing_invitation(text) from public;
grant execute on function public.accept_existing_invitation(text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('avatars','avatars',false,2097152,array['image/jpeg','image/png','image/webp'])
  on conflict (id) do update set public=false,file_size_limit=2097152,allowed_mime_types=excluded.allowed_mime_types;
create policy "own avatar upload" on storage.objects for insert to authenticated
  with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text
    and exists(select 1 from public.group_memberships m where m.user_id=(select auth.uid()) and m.status='active'));
create policy "own avatar read" on storage.objects for select to authenticated
  using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text
    and exists(select 1 from public.group_memberships m where m.user_id=(select auth.uid()) and m.status='active'));
create policy "own avatar delete" on storage.objects for delete to authenticated
  using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text
    and exists(select 1 from public.group_memberships m where m.user_id=(select auth.uid()) and m.status='active'));

-- Bootstrap the first owner auth account before applying this migration, then
-- insert their group and membership in the SQL editor as documented in README.
