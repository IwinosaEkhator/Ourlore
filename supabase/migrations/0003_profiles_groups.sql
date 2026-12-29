-- Apply after 0002 and the owner bootstrap. All media remains private.
alter table public.profiles
  add column biography text check (length(biography) <= 500),
  add column birthday date,
  add column favourite_memory text check (length(favourite_memory) <= 500),
  add column personal_quote text check (length(personal_quote) <= 240),
  add column cover_path text,
  add column yearbook_visible boolean not null default false,
  add column birthday_visible boolean not null default false,
  add column public_name_preference text not null default 'display_name'
    check (public_name_preference in ('display_name','nickname'));

alter table public.groups
  add column description text check (length(description) <= 1000),
  add column logo_path text,
  add column cover_path text,
  add column motto text check (length(motto) <= 240),
  add column yearbook_title text check (length(yearbook_title) <= 120),
  add column welcome_message text check (length(welcome_message) <= 1000),
  add column theme_primary text not null default '#b65c42' check (theme_primary ~ '^#[0-9a-fA-F]{6}$'),
  add column theme_secondary text not null default '#263b35' check (theme_secondary ~ '^#[0-9a-fA-F]{6}$'),
  add column anniversary date,
  add column portrait_path text,
  add column portrait_position integer not null default 50 check (portrait_position between 0 and 100),
  add column yearbook_published boolean not null default false,
  add column portrait_publish_consent boolean not null default false;

-- Definer avoids recursive RLS checks while restricting the result to auth.uid().
create function public.is_active_group_member(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.group_memberships
    where group_id = target and user_id = (select auth.uid()) and status = 'active')
$$;
revoke all on function public.is_active_group_member(uuid) from public;
grant execute on function public.is_active_group_member(uuid) to authenticated;

create policy "group directory membership" on public.group_memberships for select to authenticated
  using (public.is_active_group_member(group_id));
create policy "group directory profiles" on public.profiles for select to authenticated
  using (exists(select 1 from public.group_memberships m
    where m.user_id = profiles.user_id and m.status = 'active'
      and public.is_active_group_member(m.group_id)));

-- Direct group updates remain owner-only, including publication controls.
create policy "owner group update" on public.groups for update to authenticated
  using (exists(select 1 from public.group_memberships m where m.group_id = groups.id
    and m.user_id = (select auth.uid()) and m.role = 'owner' and m.status = 'active'))
  with check (exists(select 1 from public.group_memberships m where m.group_id = groups.id
    and m.user_id = (select auth.uid()) and m.role = 'owner' and m.status = 'active'));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('ourlore-media','ourlore-media',false,5242880,array['image/jpeg','image/png','image/webp'])
  on conflict (id) do update set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;

-- Paths: profiles/<uid>/<random>, groups/<group-id>/<random>.
create policy "private media read" on storage.objects for select to authenticated using (
  bucket_id='ourlore-media' and (
    ((storage.foldername(name))[1]='profiles' and (storage.foldername(name))[2]=(select auth.uid())::text)
    or ((storage.foldername(name))[1]='groups' and public.is_active_group_member(((storage.foldername(name))[2])::uuid))
  ));
create policy "private media insert" on storage.objects for insert to authenticated with check (
  bucket_id='ourlore-media' and (
    ((storage.foldername(name))[1]='profiles' and (storage.foldername(name))[2]=(select auth.uid())::text
      and exists(select 1 from public.group_memberships m where m.user_id=(select auth.uid()) and m.status='active'))
    or ((storage.foldername(name))[1]='groups' and exists(select 1 from public.group_memberships m
      where m.group_id=((storage.foldername(name))[2])::uuid and m.user_id=(select auth.uid()) and m.role='owner' and m.status='active'))
  ));
create policy "private media delete" on storage.objects for delete to authenticated using (
  bucket_id='ourlore-media' and (
    ((storage.foldername(name))[1]='profiles' and (storage.foldername(name))[2]=(select auth.uid())::text)
    or ((storage.foldername(name))[1]='groups' and exists(select 1 from public.group_memberships m
      where m.group_id=((storage.foldername(name))[2])::uuid and m.user_id=(select auth.uid()) and m.role='owner' and m.status='active'))
  ));

-- Anonymous clients receive only consented fields, never auth identifiers or birthdays.
create view public.public_yearbook_profiles with (security_invoker = true) as
  select p.user_id, case when p.public_name_preference='nickname' and nullif(p.nickname,'') is not null
    then p.nickname else p.display_name end as public_name, p.biography, p.personal_quote
  from public.profiles p where p.yearbook_visible;
revoke all on public.public_yearbook_profiles from anon;
