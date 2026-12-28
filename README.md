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

5. Run `npm run dev`. The owner signs in and completes `/onboarding`, then uses `/studio/friends` to invite friends. To email links automatically, configure `MAILJET_API_KEY`, `MAILJET_SECRET_KEY`, and a verified `MAILJET_FROM_EMAIL` in `.env.local` (and deployment secrets). Without these, copy each link and share it privately, including by WhatsApp. If delivery fails, the link remains visible to copy. A Mailjet API success means accepted for delivery, not guaranteed inbox arrival. Resending rotates the token, invalidating the previous link. The invited email address must match account signup. Existing verified users can sign in and redeem a matching link.
6. Test the whole email flow from the same browser that started signup or password recovery. Supabase's default confirmation/recovery emails return a PKCE `code` to `/auth/confirm`; this route exchanges it for a cookie session. If you customize email templates, use `{{ .ConfirmationURL }}` unless you also configure a compatible `token_hash` link. Password recovery redirects to `/reset-password`.
7. Deploy the same environment variables to Vercel (service role as a server-only secret), update the Auth Site URL and allow list to the deployment origin, and apply migrations to that project only after testing in development.
8. Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm run format:check`.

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
