-- Phase 5: explicit, revocable publication. Apply after 0004.
alter table public.memories
  add column published_at timestamptz,
  add column featured_rank integer check (featured_rank between 1 and 100);
-- Phase 4's "public" option meant ready for future publishing, not live publication.
update public.memories set visibility='draft' where visibility='public';
alter table public.memories add constraint memory_public_has_timestamp
  check ((visibility='public') = (published_at is not null));
create function public.guard_memory_publication() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (old.visibility is distinct from new.visibility or old.published_at is distinct from new.published_at
      or old.featured_rank is distinct from new.featured_rank)
     and (select auth.role()) <> 'service_role' then
    raise exception 'Use the authenticated publishing workflow';
  end if;
  return new;
end;
$$;
create trigger guard_memory_publication_before_update before update on public.memories
for each row execute function public.guard_memory_publication();
create function public.guard_new_memory_publication() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select auth.role()) <> 'service_role' and
     (new.visibility <> 'private' or new.published_at is not null or new.featured_rank is not null) then
    raise exception 'New memories must be private';
  end if;
  return new;
end;
$$;
create trigger guard_new_memory_publication_before_insert before insert on public.memories
for each row execute function public.guard_new_memory_publication();

alter table public.media_items
  add column visibility text not null default 'private' check (visibility in ('private','draft','public')),
  add column published_at timestamptz,
  add column public_path text unique,
  add column highlight_rank integer check (highlight_rank between 1 and 100),
  add constraint media_public_has_copy check (
    (visibility='public') = (published_at is not null and public_path is not null)
  ),
  add constraint media_public_path_scoped check (
    public_path is null or public_path like group_id::text || '/' || memory_id::text || '/' || id::text || '/public.%'
  );
create index media_public_idx on public.media_items(group_id,visibility,published_at desc);
create index memories_public_idx on public.memories(group_id,visibility,starts_at desc);

alter table public.groups
  add column cover_publish_consent boolean not null default false,
  add column public_sections jsonb not null default '{"memories":true,"photos":true,"videos":true,"people":true,"places":true,"recap":true}'::jsonb,
  add column public_section_order text[] not null default array['memories','photos','videos','people','places','recap'],
  add constraint public_sections_object check (jsonb_typeof(public_sections)='object');

create table public.publication_events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  actor_id uuid not null references auth.users(id),
  target_type text not null check (target_type in ('memory','media','yearbook')),
  target_id uuid not null,
  action text not null check (action in ('published','unpublished','drafted','featured','configured')),
  created_at timestamptz not null default now()
);
create index publication_events_group_idx on public.publication_events(group_id,created_at desc);
alter table public.publication_events enable row level security;
create policy "members read publication events" on public.publication_events for select to authenticated
  using (public.is_active_group_member(group_id));
-- Writes happen only from group-scoped server actions after identity checks.

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('yearbook-copies','yearbook-copies',false,52428800,array['image/webp','video/mp4'])
on conflict (id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;
-- No anonymous storage policies. Public routes check all publication and group gates.
alter table public.media_cleanup_queue drop constraint media_cleanup_queue_bucket_check;
alter table public.media_cleanup_queue add constraint media_cleanup_queue_bucket_check
  check (bucket in ('memory-originals','memory-previews','yearbook-copies'));
