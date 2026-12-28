-- Phase 1: identity and membership only. No public table write policy.
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table if not exists public.group_memberships (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','member')),
  status text not null default 'active' check (status in ('active','revoked')),
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index if not exists group_memberships_user_status_idx on public.group_memberships(user_id, status);
alter table public.groups enable row level security;
alter table public.group_memberships enable row level security;

-- Members may read their own membership. Creation, role changes and revocation
-- require a reviewed server-side invitation/admin flow in Phase 2.
create policy "read own membership" on public.group_memberships
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "read own groups" on public.groups
  for select to authenticated using (
    exists (select 1 from public.group_memberships m
      where m.group_id = groups.id and m.user_id = (select auth.uid()) and m.status = 'active')
  );

-- Create a private bucket in the Supabase dashboard before media work.
-- No storage read/write policies are granted during Phase 1.
