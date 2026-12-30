# OurLore

OurLore is a private friend-group memory archive with a public, read-only yearbook. Phase 2 adds invited sign-up, email verification, session-based Studio access, basic profiles and owner-managed invitations. Content creation and publishing remain route shells.

## Stack and setup

Next.js App Router, TypeScript strict mode, Tailwind CSS, Supabase Auth/PostgreSQL/Storage, and Lucide. Node 20+ is recommended.

1. Run `npm install`.
2. Copy `.env.example` to `.env.local`. Enter the Supabase URL, publishable key, server-only service role key and exact site origin. Never place the service role key in a `NEXT_PUBLIC_` variable or commit `.env.local`.
3. In a fresh **development** Supabase project, enable Email provider and **Confirm email**. Leave Auth's signup endpoint enabled: the `auth.users` database trigger rejects every new account without a matching, pending, unexpired invitation token. Do not disable the trigger or use another signup method that bypasses it. Disable anonymous and unneeded third-party providers. Set the Auth Site URL to `NEXT_PUBLIC_SITE_URL` and allow redirect URLs `/auth/confirm` and `/auth/confirm?next=/reset-password` at that origin. For production, configure an SMTP sender; Supabase's built-in email limits may be too restrictive.
4. Apply `supabase/migrations/0001_foundation.sql`. Create **one verified owner** using Supabase's Auth dashboard **before** applying migration 0002; record its UUID. This is the only bootstrap exception. Apply `supabase/migrations/0002_auth_invitations.sql` next. It installs the invitation-only auth trigger. In SQL Editor, insert the initial group, owner membership and owner profile, replacing the UUID and group name below. Do not leave an unassigned owner account in a shared project.

   ```sql
   with new_group as (insert into public.groups(name) values ('OurLore friends') returning id)
   insert into public.group_memberships(group_id,user_id,role,status)
   select id, 'REPLACE-WITH-OWNER-UUID'::uuid, 'owner', 'active' from new_group;
   insert into public.profiles(user_id) values ('REPLACE-WITH-OWNER-UUID'::uuid);
   ```

5. Run `npm run dev`. The owner signs in and completes `/onboarding`, then uses `/studio/friends` to invite friends. To email links automatically, configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL` with a verified sender domain in `.env.local` and Vercel Production environment variables. Redeploy after changing Vercel variables. Without these, copy each link and share it privately, including by WhatsApp. If delivery fails, the link remains visible to copy. A Resend API success means accepted for delivery, not guaranteed inbox arrival; inspect Resend's email logs for delivery status. Resending rotates the token, invalidating the previous link. The invited email address must match account signup. Existing verified users can sign in and redeem a matching link.
6. Test the whole email flow from the same browser that started signup or password recovery. Supabase's default confirmation/recovery emails return a PKCE `code` to `/auth/confirm`; this route exchanges it for a cookie session. If you customize email templates, use `{{ .ConfirmationURL }}` unless you also configure a compatible `token_hash` link. Password recovery redirects to `/reset-password`.
7. Deploy the same environment variables to Vercel (service role as a server-only secret), update the Auth Site URL and allow list to the deployment origin, and apply migrations to that project only after testing in development.
8. Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm run format:check`.

### Auth email designs and redirects

The owner invitation email is sent directly through Resend from `src/services/invitation-template.ts`. Supabase Auth sends confirmation, password recovery and account security emails through its own custom SMTP configuration. Set Supabase **Authentication → Emails → SMTP Settings** to a verified sender (Resend SMTP is supported); setting `RESEND_API_KEY` in Vercel does not configure Supabase Auth mail.

The branded Supabase HTML templates are in `supabase/email-templates/`, with matching subjects in `subjects.json`. For a hosted project, paste each HTML file and its subject into **Authentication → Emails → Templates**. `npm run` is not needed to deploy these dashboard settings. `node scripts/generate-auth-emails.mjs` regenerates the files. The six authentication templates are `confirmation`, `recovery`, `invite`, `magic_link`, `email_change` and `reauthentication`. The seven security notification templates are provided for the corresponding notification switches; they send only when enabled in Supabase.

Keep `{{ .ConfirmationURL }}` in the link templates so the existing `/auth/confirm` route can exchange Supabase's PKCE code for a session. Set Supabase's Site URL to the stable production origin and allow the exact `/auth/confirm` and `/auth/confirm?next=/reset-password` URLs for production and the local origin. After changing URLs, request a **new** verification or recovery email; links already issued retain their old destination. The current production origin is `https://ourlore-seven.vercel.app`; local development uses `http://localhost:3000`.

## Structure

- `src/app/(public)`: public yearbook and its layout
- `src/app/(auth)`: login, invitation, recovery, verification and onboarding screens
- `src/app/(studio)`: protected Studio pages, owner friend management and settings
- `src/components`: shared navigation, cards, forms, buttons, dialog and states
- `src/lib/supabase`, `src/lib/auth`, `src/middleware.ts`: session clients, refresh and server membership/role guard
- `src/features`, `src/services`, `src/hooks`, `src/validation`, `src/types`: feature organization for future phases
- `supabase/migrations`: database foundation with row-level security
- `tests`: basic architecture checks

## Security and roadmap

The Studio checks `auth.getUser()`, confirmed email, an active group membership and completed profile on the server. Owner mutations recheck role and group before using the server-only service key. The signup trigger validates and consumes a SHA-256-hashed 256-bit invitation token atomically. RLS denies direct invitation and membership mutations, private profiles are self-readable, and avatar storage is private and owner-scoped. Removed members lose group and storage access on the next request. Existing signed-in users redeem invitations through a verified-email RPC. The public yearbook has only placeholders and no private queries. Next phases must add content RLS and group-scoped server mutations before implementing uploads or publishing.

Next: (3) deeper friend profiles/group settings, (4) media/memories, (5) yearbook/publishing, (6) recaps, (7) social/time capsules, (8) security/testing/deployment. **Live Supabase behavior is unverified here** because this workspace has no configured project. Before inviting real friends, exercise signup, confirmation, reset, expiry/revocation/reuse, removal, cross-group isolation and storage RLS against a development project. The optional avatar upload checks size and file signatures; full image parsing and malware scanning are future hardening tasks. No photo gallery, memory editor or recap was implemented in Phase 2.
# Phase 3 database setup

After the verified owner account and migration 0002 have been bootstrapped, apply
`supabase/migrations/0003_profiles_groups.sql` in the Supabase SQL editor. It adds
profile and group fields and creates the private `ourlore-media` bucket. Keep
both `avatars` and `ourlore-media` private. Group media and friend images are
served through authenticated Studio routes. Public media routes serve only
approved portrait and opted-in profile pictures from the configured group.

To publish an approved group yearbook, set the server-only
`OURLORE_PUBLIC_GROUP_ID` to that group's UUID. The owner must turn on group
yearbook publishing, each member must opt into the public yearbook, and the
portrait requires separate group portrait consent. Without these settings,
the public pages show empty states and a non-photographic cover.

## Phase 4 private archive

Apply `supabase/migrations/0004_memories_media.sql` after 0003. It creates
group-scoped albums, attendees, media, friend tags, favorites, upload intents,
and a retryable cleanup queue. `memory-originals` and `memory-previews` are
private buckets. No public media policies or endpoints are added. The server
checks membership for every signed download, and signed media URLs expire.

Uploads go directly from the browser to Supabase through a path-specific signed
upload URL. The server validates the received file before recording it. The
browser makes video thumbnails locally; no paid processing service is needed.
Supabase Storage must allow the website origin for direct browser uploads.
Optionally set `OURLORE_MAX_VIDEO_MB` (1–50; default 50). The group quota is
300 MB and 500 media items by default; `groups.media_limit_bytes` can be
adjusted for the group after reviewing available Supabase storage. Photos are
limited to 5 MB. Original files are retained; separate WebP previews save
viewing bandwidth. Large videos use standard signed uploads, which Supabase
recommends replacing with resumable uploads when reliability becomes an issue.

Run `npm run media:cleanup` regularly (for example daily through a trusted
server scheduler). It retries failed deletions and removes unreferenced
originals/previews older than 24 hours. Do not run it without the server-only
Supabase credentials. The current Studio archive remains private even when an
album is marked ready for future publication; public publishing is Phase 5.

## Phase 5 public yearbook

Apply `supabase/migrations/0005_public_yearbook.sql` after 0004. Previously
"public" Phase 4 albums become drafts because they have not been explicitly
published. The owner must enable the yearbook in Studio Publishing, and
`OURLORE_PUBLIC_GROUP_ID` must match that group. Album creators publish their
own albums; each uploader separately approves their own photos or videos.
Public pages check group, album, media and profile consent before delivery.
Published image copies are re-encoded without embedded metadata in a private
bucket.

Video publication uses the bundled `ffmpeg-static` executable on the server.
`next.config.ts` includes it in the Studio publishing function trace for Vercel.
Optionally set the server-only `OURLORE_FFMPEG_PATH` to override the bundled
binary (for example your local Windows installation). Do not set a Windows
path in Vercel. The publishing action re-encodes video and audio and strips
container metadata before storing a private public copy. Ensure the deployment
has enough temporary disk, memory and execution time for a 50 MB video.
No paid processing provider is required. Verify a real video publication on
the deployed function before enabling public video sharing.

Set `NEXT_PUBLIC_SITE_URL` to the public deployment origin for social metadata.
Schedule `npm run media:cleanup` after applying 0005 to remove abandoned public
copies too. The public delivery route issues 15-second signed media URLs; a
visitor who already received a URL or downloaded a file may retain it after
unpublishing. The publishing dashboard warns contributors about copying.
The interactive yearly recap remains a later phase.

## Phase 7 friendship features

Apply `supabase/migrations/0008_friendship.sql` after 0007 in the Supabase SQL
editor. It adds group-scoped interactions, awards, private votes, capsules,
plans, journal entries, milestones, soundtrack references, and notifications.
The `capsule-media` bucket is private and has no client storage policy; the
current capsule composer accepts text only. Sealed contents have no authenticated
database SELECT policy and are read through an authenticated, recipient-checked
API only after the opening date. The service role key must remain server-only.

`.github/workflows/friendship-dispatch.yml` runs `npm run friendship:dispatch`
daily at about 07:17 Africa/Lagos (06:17 UTC) and supports a manual run. To
activate it, commit the workflow and dispatcher to the repository's default
branch. In the GitHub repository, open **Settings → Secrets and variables →
Actions → New repository secret** and set `NEXT_PUBLIC_SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY`. These are GitHub Actions secrets, separate from
the Vercel environment variables. Do not put their values in workflow YAML or
commit `.env.local`. Apply migration 0008 first.

After the workflow reaches the default branch and both secrets are set, open
**Actions → Friendship notifications → Run workflow** once and check the run
log for a successful completion. It sends idempotent opening, birthday (only
where birthday visibility is enabled), anniversary, milestone and recap
notifications. The job uses the Lagos calendar date and does not expose a
public HTTP route. GitHub's scheduled runs can start late; monitor the Actions
history and rerun a failed job after fixing its cause.

Live database migration and access tests need a configured Supabase project.
Photo/video capsule attachments, editing drafts, invitation notifications for
unregistered recipients, approved award results in public recaps, and optimistic
interaction rollback remain to be implemented. Social data is not published.
