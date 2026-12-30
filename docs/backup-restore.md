# OurLore backup and restore runbook

The Studio owner can download group metadata at `/studio/settings/storage`.
The JSON file contains album and media records, tags, plans, journal entries,
milestones and soundtrack references. It contains private group information:
store it encrypted. It is **not** a database backup and does not include image
or video bytes, accounts, sealed capsule contents, votes, or notification data.
Original media can be downloaded from its Studio album by an authorized member.

For a full backup, use a separately secured operator machine:

1. Record the project reference, migration version, Auth URL configuration,
   storage bucket settings, and the application deployment commit. Keep secrets
   in a password manager, not in the export or repository.
2. Use the current Supabase CLI backup guide to export roles, schema and data
   as separate files using the **session pooler** database connection. Check
   the CLI version and its `db dump --remote` flags before running. Supabase's
   normal dump excludes managed schemas, so explicitly account for Auth users,
   custom Auth triggers and Storage policies when planning a full migration.
3. Separately download every private Storage bucket: `ourlore-media`,
   `memory-originals`, `memory-previews`, `yearbook-copies`, and `recap-audio`.
   `avatars` and `capsule-media` may also exist. Use the Supabase Storage CLI
   or an S3-compatible client. Database backups contain Storage metadata,
   **not the object bytes**.
4. Encrypt and store database and object copies off-site. Keep dated copies,
   and verify counts plus a sample of downloaded originals. Never commit dumps
   or place them in a public GitHub Actions artifact.

For restoration, create an **isolated new Supabase project**. Restore schema,
roles and data with the current Supabase restoration guide, then transfer
Storage objects into matching private buckets and paths. Reapply custom Auth
trigger and Storage policies if the dump excluded them. Reconfigure Auth redirect
URLs, SMTP, Vercel environment variables and GitHub Actions secrets for the new
project. Test owner/member/anonymous access, sealed capsules, original downloads,
public yearbook consent and notification dispatch before switching DNS or the
public group ID. Do not overwrite the live project until the restored copy has
passed these checks.

No restore drill has been completed yet. The current deletion flow permanently
removes an album and its original files after title confirmation; a recent
off-site backup is the recovery path.

References:
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/deployment/ci/backups
- https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- https://supabase.com/docs/guides/storage/management/download-objects
