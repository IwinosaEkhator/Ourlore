-- Phase 4. Apply after 0003. No anonymous policies or public media URLs.
create table public.memories (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  creator_id uuid not null references auth.users(id),
  title text not null check (length(btrim(title)) between 1 and 120),
  story text not null default '' check (length(story) <= 10000),
  starts_at timestamptz,
  location_name text check (location_name is null or length(location_name) <= 160),
  latitude numeric(9,6) check (latitude between -90 and 90),
  longitude numeric(9,6) check (longitude between -180 and 180),
  category text not null default 'hangout' check (category in ('hangout','moment','celebration','trip','other')),
  visibility text not null default 'private' check (visibility in ('private','draft','public')),
  cover_media_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,group_id)
);
create index memories_group_date_idx on public.memories(group_id,starts_at desc nulls last,created_at desc);
create index memories_group_location_idx on public.memories(group_id,location_name);
alter table public.memories enable row level security;
create policy "group reads memories" on public.memories for select to authenticated using (public.is_active_group_member(group_id));
create policy "member creates memories" on public.memories for insert to authenticated
  with check (creator_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "creator edits memories" on public.memories for update to authenticated
  using (creator_id=(select auth.uid()) and public.is_active_group_member(group_id))
  with check (creator_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "creator deletes memories" on public.memories for delete to authenticated
  using (creator_id=(select auth.uid()) and public.is_active_group_member(group_id));

create table public.memory_attendees (
  group_id uuid not null,
  memory_id uuid not null,
  user_id uuid not null,
  primary key(memory_id,user_id),
  foreign key(memory_id,group_id) references public.memories(id,group_id) on delete cascade,
  foreign key(group_id,user_id) references public.group_memberships(group_id,user_id)
);
alter table public.memory_attendees enable row level security;
create policy "group reads attendees" on public.memory_attendees for select to authenticated using (public.is_active_group_member(group_id));
create policy "creator tags attendees" on public.memory_attendees for insert to authenticated
  with check (public.is_active_group_member(group_id) and exists(select 1 from public.memories m
    where m.id=memory_id and m.group_id=memory_attendees.group_id and m.creator_id=(select auth.uid()))
    and exists(select 1 from public.group_memberships gm where gm.group_id=memory_attendees.group_id and gm.user_id=memory_attendees.user_id and gm.status='active'));
create policy "creator untags attendees" on public.memory_attendees for delete to authenticated
  using (public.is_active_group_member(group_id) and exists(select 1 from public.memories m
    where m.id=memory_id and m.group_id=memory_attendees.group_id and m.creator_id=(select auth.uid())));

create table public.media_items (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  memory_id uuid not null,
  uploader_id uuid not null references auth.users(id),
  kind text not null check (kind in ('photo','video')),
  original_path text not null unique,
  preview_path text unique,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0 and byte_size <= 52428800),
  preview_bytes bigint not null default 0 check (preview_bytes between 0 and 2097152),
  duration_seconds numeric(10,2) check (duration_seconds between 0 and 86400),
  caption text not null default '' check (length(caption) <= 500),
  is_group_picture boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key(memory_id,group_id) references public.memories(id,group_id) on delete cascade,
  unique(id,memory_id),
  check (original_path like group_id::text || '/' || memory_id::text || '/' || id::text || '/original.%'),
  check (preview_path is null or preview_path like group_id::text || '/' || memory_id::text || '/' || id::text || '/preview.%')
);
create index media_group_memory_idx on public.media_items(group_id,memory_id,created_at);
create index media_uploader_idx on public.media_items(group_id,uploader_id);
alter table public.media_items enable row level security;
create policy "group reads media" on public.media_items for select to authenticated using (public.is_active_group_member(group_id));
-- Metadata mutations are server-only after identity, group and uploader checks.
-- This prevents direct clients from injecting paths or bypassing file validation.

create table public.media_tags (
  group_id uuid not null,
  media_id uuid not null references public.media_items(id) on delete cascade,
  user_id uuid not null,
  primary key(media_id,user_id),
  foreign key(group_id,user_id) references public.group_memberships(group_id,user_id)
);
alter table public.media_tags enable row level security;
create policy "group reads media tags" on public.media_tags for select to authenticated using (public.is_active_group_member(group_id));
create policy "uploader adds tags" on public.media_tags for insert to authenticated
  with check (public.is_active_group_member(group_id) and exists(select 1 from public.media_items mi
    where mi.id=media_id and mi.group_id=media_tags.group_id and mi.uploader_id=(select auth.uid()))
    and exists(select 1 from public.group_memberships gm where gm.group_id=media_tags.group_id and gm.user_id=media_tags.user_id and gm.status='active'));
create policy "uploader removes tags" on public.media_tags for delete to authenticated
  using (public.is_active_group_member(group_id) and exists(select 1 from public.media_items mi
    where mi.id=media_id and mi.group_id=media_tags.group_id and mi.uploader_id=(select auth.uid())));

create table public.favorite_media (
  group_id uuid not null,
  media_id uuid not null references public.media_items(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  primary key(media_id,user_id)
);
alter table public.favorite_media enable row level security;
create policy "own favorites read" on public.favorite_media for select to authenticated using (user_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "own favorites add" on public.favorite_media for insert to authenticated
  with check (user_id=(select auth.uid()) and public.is_active_group_member(group_id) and exists(select 1 from public.media_items mi where mi.id=media_id and mi.group_id=favorite_media.group_id));
create policy "own favorites remove" on public.favorite_media for delete to authenticated using (user_id=(select auth.uid()) and public.is_active_group_member(group_id));

alter table public.memories add constraint memory_cover_belongs_to_memory
  foreign key(cover_media_id,id) references public.media_items(id,memory_id) on delete set null (cover_media_id);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('memory-originals','memory-originals',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/webm'])
  on conflict (id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('memory-previews','memory-previews',false,2097152,array['image/jpeg','image/webp'])
  on conflict (id) do update set public=false,file_size_limit=2097152,allowed_mime_types=excluded.allowed_mime_types;

-- Uploads are made only by authenticated server endpoints after checking the memory.
-- No direct storage insert/update/delete grants to browsers. Group members may
-- download stored items through short-lived signed URLs issued after an access check.

alter table public.groups add column media_limit_bytes bigint not null default 314572800 check (media_limit_bytes between 10485760 and 10737418240);

create function public.enforce_media_quota() returns trigger
language plpgsql security definer set search_path = '' as $$
declare current_bytes bigint;
declare current_count integer;
declare quota bigint;
begin
  select media_limit_bytes into quota from public.groups where id=new.group_id for update;
  select coalesce(sum(byte_size+preview_bytes),0),count(*) into current_bytes,current_count
    from public.media_items where group_id=new.group_id and (tg_op='INSERT' or id<>new.id);
  if (tg_op='INSERT' and current_count >= 500) or current_bytes+new.byte_size+new.preview_bytes > quota then
    raise exception 'Group media storage limit reached';
  end if;
  return new;
end;
$$;
create trigger enforce_media_quota_before_write before insert or update of byte_size,preview_bytes on public.media_items
  for each row execute function public.enforce_media_quota();

create table public.media_cleanup_queue (
  id uuid primary key default gen_random_uuid(),
  bucket text not null check (bucket in ('memory-originals','memory-previews')),
  storage_path text not null,
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  unique(bucket,storage_path)
);
alter table public.media_cleanup_queue enable row level security;
-- Service-only cleanup. No authenticated or anonymous policies.

create table public.media_upload_intents (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  memory_id uuid not null,
  uploader_id uuid not null references auth.users(id),
  kind text not null check (kind in ('photo','video')),
  mime_type text not null,
  expected_bytes bigint not null check (expected_bytes between 1 and 52428800),
  original_path text not null unique,
  created_at timestamptz not null default now(),
  finalized_at timestamptz,
  replaces_media_id uuid references public.media_items(id) on delete set null,
  foreign key(memory_id,group_id) references public.memories(id,group_id) on delete cascade
);
create index media_upload_intents_pending_idx on public.media_upload_intents(group_id,uploader_id,created_at) where finalized_at is null;
alter table public.media_upload_intents enable row level security;
-- Service-only intents. A signed token only permits one path and expires.
