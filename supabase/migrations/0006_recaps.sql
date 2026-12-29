-- Apply after 0005. Recap metadata contains no copied private content.
alter table public.memories add column recap_location_public boolean not null default false;
create table public.yearly_recaps (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  year integer not null check (year between 1900 and 2200),
  person_id uuid references auth.users(id),
  cover_media_id uuid,
  chapters jsonb not null default '[]'::jsonb check (jsonb_typeof(chapters)='array'),
  featured_media_ids uuid[] not null default '{}',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(group_id,year,person_id),
  foreign key(cover_media_id) references public.media_items(id) on delete set null
);
create unique index yearly_recaps_group_year_idx on public.yearly_recaps(group_id,year) where person_id is null;
create index yearly_recaps_archive_idx on public.yearly_recaps(group_id,year desc);
alter table public.yearly_recaps enable row level security;
create policy "active members read group recaps" on public.yearly_recaps for select to authenticated
  using (public.is_active_group_member(group_id) and (person_id is null or person_id=(select auth.uid())));
-- All writes use server actions after membership and ownership checks.
