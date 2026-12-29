-- Phase 7. Apply after 0007. All social data remains group-private.
create table public.memory_reactions (
 id uuid primary key default gen_random_uuid(), group_id uuid not null, memory_id uuid not null, media_id uuid,
 user_id uuid not null references auth.users(id), emoji text not null check (emoji in ('heart','laugh','wow','warm')),
 created_at timestamptz not null default now(),
 foreign key(memory_id,group_id) references public.memories(id,group_id) on delete cascade,
 foreign key(media_id,memory_id) references public.media_items(id,memory_id) on delete cascade
);
create unique index memory_reaction_unique_idx on public.memory_reactions(memory_id,coalesce(media_id,'00000000-0000-0000-0000-000000000000'::uuid),user_id,emoji);
alter table public.memory_reactions enable row level security;
create policy "members read reactions" on public.memory_reactions for select to authenticated using (public.is_active_group_member(group_id));
create policy "own reactions insert" on public.memory_reactions for insert to authenticated with check (user_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "own reactions delete" on public.memory_reactions for delete to authenticated using (user_id=(select auth.uid()) and public.is_active_group_member(group_id));

create table public.memory_comments (
 id uuid primary key default gen_random_uuid(), group_id uuid not null, memory_id uuid not null,
 media_id uuid, parent_id uuid references public.memory_comments(id) on delete cascade,
 author_id uuid not null references auth.users(id), body text not null check (length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(memory_id,group_id) references public.memories(id,group_id) on delete cascade,
 foreign key(media_id,memory_id) references public.media_items(id,memory_id) on delete cascade,
 unique(id,memory_id,group_id),
 foreign key(parent_id,memory_id,group_id) references public.memory_comments(id,memory_id,group_id) on delete cascade
);
create index comments_memory_idx on public.memory_comments(group_id,memory_id,created_at);
alter table public.memory_comments enable row level security;
create policy "members read comments" on public.memory_comments for select to authenticated using (public.is_active_group_member(group_id));
create policy "own comments insert" on public.memory_comments for insert to authenticated with check (author_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "own comments update" on public.memory_comments for update to authenticated using (author_id=(select auth.uid()) and public.is_active_group_member(group_id)) with check (author_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "own comments delete" on public.memory_comments for delete to authenticated using (author_id=(select auth.uid()) and public.is_active_group_member(group_id));
create table public.comment_mentions (
 comment_id uuid not null references public.memory_comments(id) on delete cascade, group_id uuid not null,
 user_id uuid not null references auth.users(id), primary key(comment_id,user_id)
);
alter table public.comment_mentions enable row level security;
create policy "members read mentions" on public.comment_mentions for select to authenticated using (public.is_active_group_member(group_id));
-- Mentions are inserted by the server after group membership validation.
create table public.favorite_memories (
 group_id uuid not null, memory_id uuid not null, user_id uuid not null references auth.users(id),
 created_at timestamptz not null default now(), primary key(memory_id,user_id),
 foreign key(memory_id,group_id) references public.memories(id,group_id) on delete cascade
);
alter table public.favorite_memories enable row level security;
create policy "own saved memories" on public.favorite_memories for select to authenticated using (user_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "save memory" on public.favorite_memories for insert to authenticated with check (user_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "unsave memory" on public.favorite_memories for delete to authenticated using (user_id=(select auth.uid()) and public.is_active_group_member(group_id));

create table public.friendship_awards (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.groups(id) on delete cascade,
 year integer not null check (year between 1900 and 2200), title text not null check (length(btrim(title)) between 1 and 100),
 description text not null default '' check (length(description)<=500), deadline timestamptz not null,
 results_approved boolean not null default false, created_by uuid not null references auth.users(id), created_at timestamptz not null default now()
);
alter table public.friendship_awards enable row level security;
create policy "members read awards" on public.friendship_awards for select to authenticated using (public.is_active_group_member(group_id));
create table public.award_nominations (
 award_id uuid not null references public.friendship_awards(id) on delete cascade, group_id uuid not null,
 nominee_id uuid not null references auth.users(id), nominated_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), primary key(award_id,nominee_id,nominated_by)
);
alter table public.award_nominations enable row level security;
create policy "members read nominations" on public.award_nominations for select to authenticated using (public.is_active_group_member(group_id));
create table public.award_votes (
 award_id uuid not null references public.friendship_awards(id) on delete cascade, group_id uuid not null,
 voter_id uuid not null references auth.users(id), nominee_id uuid not null references auth.users(id),
 created_at timestamptz not null default now(), primary key(award_id,voter_id)
);
alter table public.award_votes enable row level security;
create policy "own votes only" on public.award_votes for select to authenticated using (voter_id=(select auth.uid()) and public.is_active_group_member(group_id));
-- Nomination and voting writes are server-only, with deadline and candidate checks.

create table public.time_capsules (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.groups(id) on delete cascade,
 creator_id uuid not null references auth.users(id), kind text not null check (kind in ('self','group','friends')),
 title text not null check (length(btrim(title)) between 1 and 120), opens_at timestamptz not null,
 status text not null default 'draft' check (status in ('draft','sealed')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.time_capsules enable row level security;
create policy "creator sees capsule metadata" on public.time_capsules for select to authenticated using (creator_id=(select auth.uid()) and public.is_active_group_member(group_id));
create table public.capsule_recipients (
 capsule_id uuid not null references public.time_capsules(id) on delete cascade, group_id uuid not null,
 user_id uuid not null references auth.users(id), primary key(capsule_id,user_id)
);
alter table public.capsule_recipients enable row level security;
create policy "creator reads recipients" on public.capsule_recipients for select to authenticated using (exists(select 1 from public.time_capsules c where c.id=capsule_id and c.creator_id=(select auth.uid()) and c.group_id=capsule_recipients.group_id));
-- No authenticated SELECT policy for content or storage. Even creators cannot read sealed content early.
create table public.capsule_contents (
 capsule_id uuid primary key references public.time_capsules(id) on delete cascade,
 body text not null default '' check (length(body)<=20000), storage_path text, media_mime text,
 check (storage_path is null or media_mime in ('image/jpeg','image/png','image/webp','video/mp4','video/webm'))
);
alter table public.capsule_contents enable row level security;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('capsule-media','capsule-media',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/webm'])
on conflict(id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;

create table public.bucket_plans (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.groups(id) on delete cascade,
 creator_id uuid not null references auth.users(id), title text not null check (length(btrim(title)) between 1 and 160),
 description text not null default '' check (length(description)<=1000), target_date date,
 completed_at timestamptz, memory_id uuid, created_at timestamptz not null default now(),
 unique(id,group_id),
 foreign key(memory_id,group_id) references public.memories(id,group_id) on delete set null (memory_id)
);
alter table public.bucket_plans enable row level security;
create policy "members read plans" on public.bucket_plans for select to authenticated using (public.is_active_group_member(group_id));
create policy "member adds plans" on public.bucket_plans for insert to authenticated with check (creator_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "creator updates plans" on public.bucket_plans for update to authenticated using (creator_id=(select auth.uid()) and public.is_active_group_member(group_id)) with check (creator_id=(select auth.uid()) and public.is_active_group_member(group_id));
create table public.bucket_votes (
 plan_id uuid not null, group_id uuid not null,
 user_id uuid not null references auth.users(id), primary key(plan_id,user_id),
 foreign key(plan_id,group_id) references public.bucket_plans(id,group_id) on delete cascade
);
alter table public.bucket_votes enable row level security;
create policy "members read plan votes" on public.bucket_votes for select to authenticated using (public.is_active_group_member(group_id));
create policy "own plan vote" on public.bucket_votes for insert to authenticated with check (user_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "remove own plan vote" on public.bucket_votes for delete to authenticated using (user_id=(select auth.uid()) and public.is_active_group_member(group_id));

create table public.friendship_journal (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.groups(id) on delete cascade,
 author_id uuid not null references auth.users(id), year integer not null check (year between 1900 and 2200),
 category text not null check (category in ('joke','quote','story','appreciation','reflection','tradition')),
 title text not null check (length(btrim(title)) between 1 and 120), body text not null check (length(btrim(body)) between 1 and 5000),
 created_at timestamptz not null default now()
);
alter table public.friendship_journal enable row level security;
create policy "members read journal" on public.friendship_journal for select to authenticated using (public.is_active_group_member(group_id));
create policy "member adds journal" on public.friendship_journal for insert to authenticated with check (author_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "author edits journal" on public.friendship_journal for update to authenticated using (author_id=(select auth.uid()) and public.is_active_group_member(group_id)) with check (author_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "author deletes journal" on public.friendship_journal for delete to authenticated using (author_id=(select auth.uid()) and public.is_active_group_member(group_id));

create table public.friendship_milestones (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.groups(id) on delete cascade,
 creator_id uuid not null references auth.users(id), subject_id uuid,
 title text not null check (length(btrim(title)) between 1 and 120), occurs_on date not null,
 kind text not null check (kind in ('friendship','achievement','celebration')),
 created_at timestamptz not null default now(),
 foreign key(group_id,subject_id) references public.group_memberships(group_id,user_id)
);
alter table public.friendship_milestones enable row level security;
create policy "members read milestones" on public.friendship_milestones for select to authenticated using (public.is_active_group_member(group_id));
create policy "member adds milestones" on public.friendship_milestones for insert to authenticated with check (creator_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "creator edits milestones" on public.friendship_milestones for update to authenticated using (creator_id=(select auth.uid()) and public.is_active_group_member(group_id)) with check (creator_id=(select auth.uid()) and public.is_active_group_member(group_id));

create table public.group_soundtrack (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.groups(id) on delete cascade,
 creator_id uuid not null references auth.users(id), title text not null check (length(btrim(title)) between 1 and 160),
 artist text not null check (length(btrim(artist)) between 1 and 160), description text not null default '' check (length(description)<=500),
 memory_id uuid, listening_url text check (listening_url is null or (length(listening_url)<=500 and listening_url ~ '^https://')),
 foreign key(memory_id,group_id) references public.memories(id,group_id) on delete set null (memory_id),
 created_at timestamptz not null default now()
);
alter table public.group_soundtrack enable row level security;
create policy "members read soundtrack" on public.group_soundtrack for select to authenticated using (public.is_active_group_member(group_id));
create policy "member adds soundtrack" on public.group_soundtrack for insert to authenticated with check (creator_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "creator edits soundtrack" on public.group_soundtrack for update to authenticated using (creator_id=(select auth.uid()) and public.is_active_group_member(group_id)) with check (creator_id=(select auth.uid()) and public.is_active_group_member(group_id));

create table public.studio_notifications (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.groups(id) on delete cascade,
 user_id uuid not null references auth.users(id), actor_id uuid references auth.users(id),
 kind text not null check (kind in ('invitation','comment','reply','mention','tag','celebration','capsule','award','recap')),
 target_path text not null default '/studio', body text not null check (length(body)<=240),
 read_at timestamptz, created_at timestamptz not null default now(), event_key text unique
);
create index notifications_user_idx on public.studio_notifications(user_id,created_at desc);
alter table public.studio_notifications enable row level security;
create policy "own notifications" on public.studio_notifications for select to authenticated using (user_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "mark own notifications" on public.studio_notifications for update to authenticated using (user_id=(select auth.uid()) and public.is_active_group_member(group_id)) with check (user_id=(select auth.uid()) and public.is_active_group_member(group_id));
create table public.notification_preferences (
 user_id uuid not null references auth.users(id), group_id uuid not null references public.groups(id) on delete cascade,
 kind text not null check (kind in ('invitation','comment','reply','mention','tag','celebration','capsule','award','recap')),
 enabled boolean not null default true, primary key(user_id,group_id,kind)
);
alter table public.notification_preferences enable row level security;
create policy "own preferences read" on public.notification_preferences for select to authenticated using (user_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "own preferences insert" on public.notification_preferences for insert to authenticated with check (user_id=(select auth.uid()) and public.is_active_group_member(group_id));
create policy "own preferences update" on public.notification_preferences for update to authenticated using (user_id=(select auth.uid()) and public.is_active_group_member(group_id)) with check (user_id=(select auth.uid()) and public.is_active_group_member(group_id));
