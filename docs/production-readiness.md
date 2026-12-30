# OurLore production readiness review

Reviewed 29 December 2026. This is a code and local-build review, not a live
security certification. Existing work in the public pages and design system
was preserved. **Status: not production ready.** Migration 0009, isolated
database and browser tests, backups and a live deployment verification remain
critical gates.

## Requirement classification

| Area | Status | Evidence and remaining work |
| --- | --- | --- |
| Authentication and sessions | Partial | Supabase `getUser()` on server, confirmed email gate, global sign-out, reset links and invitation-only trigger exist. Live redirect URLs, SMTP delivery, revoked-session behavior and abuse testing need verification. |
| RLS and group roles | Partial | Group-scoped policies and service-only media writes exist. Migration 0009 makes direct profile reads self-only, masks hidden birthdays in a group view, requires verified membership, restricts notification updates and guards album deletion. Apply and test against real Postgres. |
| API/actions, input and rate limits | Partial. | Server membership/ownership checks and Zod validation cover major mutations. Migration 0009 adds an atomic limiter to login, signup, reset, resend, invitations and upload preparation. Other endpoints still need coverage and hostile request tests. |
| Invitation security | Partial | 256-bit random token, SHA-256 stored hash, expiry, row-locked one-use redemption and email match. Verify race behavior and delivery against the live Auth configuration. |
| Public/private separation | Partial | Public service projects approved fields, album/media gates, private buckets and 15-second signed media redirects. Migration 0009 protects hidden birthdays at the database boundary. Test anonymous access and revocation live. |
| Public recap and media privacy | Partial | Recap statistics filter published albums/media and consented people; the public player now receives a narrow payload without account IDs. Public image copies use Sharp and public videos strip metadata through FFmpeg. Newly uploaded public copies set cache lifetime to zero. Previously issued URLs or downloaded files cannot be recalled; old copies need republishing to adopt cache settings. |
| Capsule restrictions | Partial | No authenticated content SELECT/storage policy, server opening date and recipient check. Photo/video capsule attachments and draft editing are outstanding. Test recipient, date and cross-group access against live RLS. |
| Upload processing and quotas | Partial | Signatures, sizes, image decoding/compression, video container plausibility, private signed upload paths, group quota trigger, and cleanup queue exist. Private video validation does not fully decode every stream. Public FFmpeg execution on Vercel and real failed-upload recovery remain unverified. |
| Performance | Partial | Date/media indexes and pagination exist; migration 0009 adds capsule/milestone indexes. The public media list loads up to 500 items, several pages use plain images, and client bundle/mobile throughput need measurements. |
| Automated tests | Partial | Pure access, media validation, recap, invitation and capsule tests run locally. Isolated Postgres RLS integration, upload, publishing, E2E, mobile gestures and notification dispatch tests are missing. |
| Isolated database and E2E tests | Missing | No disposable Supabase test project or browser test harness is configured. Private production memories must never serve as test fixtures. |
| UI/UX QA | Partial | Reusable toast, loaders, empty states, confirmations and responsive styles exist. Root error boundary added. Full keyboard, screen-reader, touch, mobile viewport and broken-link sweep is outstanding. |
| Backup and recovery | Partial | Owner metadata export and per-file original download exist. See `docs/backup-restore.md`. No verified off-site database/object backup or restore drill exists; deletion is still permanent after explicit title/DELETE confirmation. |
| Deployment | Partial | Vercel build configuration, private Supabase buckets, FFmpeg static bundle and GitHub notification workflow exist. Media cleanup workflow is prepared but must be committed and manually verified. Production environment, migrations, Auth redirect URLs and live transcode need validation. |
| Monitoring | Partial | `/api/health` returns only ok/degraded, upload failures have structured redacted error events, Studio displays storage usage, and GitHub Actions records scheduled runs. No central alerting, dedicated durable job-run table or quota warning exists. |
| Live integration verification | Unverified | No Phase 8 migration, deployed FFmpeg run, anonymous abuse suite, restore drill or mobile device sweep has been performed. |

## Critical gates before launch

1. Back up database **and Storage object bytes** off-site; perform a restore
   into an isolated project. The Studio metadata export alone is insufficient.
2. Apply migration `0009_production_hardening.sql` after 0008, before deploying
   code that queries `studio_profiles` or invokes `consume_request_limit`.
   Check the view's grants, birthday masking, self-profile edits, direct
   PostgREST denial, and verified-email membership on a disposable test group.
3. Run isolated tests with owner, member, revoked member, unverified user and
   anonymous sessions. Test guessed private media paths, album/media publication
   and unpublication, sealed capsules, rate limits and cross-group requests.
4. Verify a real image/video publication and FFmpeg transcode on the deployed
   Vercel function. Check output metadata, signed URL expiry and old URL behavior
   after unpublishing. Test a failed upload and subsequent cleanup without
   touching real private memories.
5. Verify Auth redirect allowlist, invitation and password email delivery,
   GitHub notification dispatch and cleanup job, plus a healthy response from
   `/api/health` and an intentional degraded response in staging.
6. Review destructive media deletion and establish a recoverable trash or
   verified backup before relying on the app as the sole memory archive.

## Environment and deployment checklist

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel and GitHub Actions | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel | Client Auth/Data API key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel Secret and GitHub Actions secret | Server-only administration; never expose in client code/logs. |
| `NEXT_PUBLIC_SITE_URL` | Vercel | Exact public HTTPS origin for redirects and social links. |
| `OURLORE_PUBLIC_GROUP_ID` | Vercel | Only group eligible for public yearbook queries. |
| `MAILJET_API_KEY`, `MAILJET_SECRET_KEY`, `MAILJET_FROM_EMAIL` | Vercel Secret/config | Invitation email delivery. |
| `OURLORE_MAX_VIDEO_MB` | Optional Vercel | 1–50 MB, default 50. |
| `OURLORE_FFMPEG_PATH` | Optional server override | Leave unset on Vercel for bundled `ffmpeg-static`; local Windows path is not portable. |

Apply migrations in order through 0009 in a backed-up project. Keep Supabase
Auth registration invitation-only, set Site URL and allowed `/auth/confirm`
redirects to the production domain, and check the listed private buckets and
RLS policies. Deploy the Next.js app, inspect build traces for the FFmpeg
binary, then run the deployment smoke checks above. Commit
`.github/workflows/media-cleanup.yml` to the default branch, configure the two
GitHub Actions Supabase secrets and run it manually once. The notification
workflow already had one successful manual run; that does not verify cleanup.

The application quota defaults to **300 MiB of originals plus previews per
group and 500 media records**. Photos are capped at 5 MiB, videos at 50 MiB
unless configured lower. Public copies, recap audio and profile/group images
consume additional Supabase storage outside this application quota. Compare
actual project usage to the current Supabase plan limits before launch.

## Verification record

On 29 December 2026, local `npm test` passed 22/22 tests, `npm run
typecheck` passed, `npm run lint` exited successfully with 21 existing
`<img>` performance warnings, and `npm run build` completed successfully.
The static build generated 11 pages and traced server functions. No isolated
database, E2E, live FFmpeg, restore or mobile device test has been completed
in this review. The SQL migration is code-reviewed but has not run against a
disposable or production database. Do not interpret a passing build as proof
of production security.
