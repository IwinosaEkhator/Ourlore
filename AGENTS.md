# OurLore contributor notes

Use the single Next.js App Router application. Keep public, authentication and Studio route groups separate. New feature code belongs under `src/features`; shared UI belongs under `src/components`; server-only data access belongs under `src/services` or `src/lib`.

Use strict TypeScript and small accessible components. Preserve the warm paper, ink and terracotta design tokens in `src/app/globals.css`. Run lint, typecheck, test and build before reporting a phase complete.

Invitation-only membership is mandatory. Never enable public sign-up without an invitation gate. Never use mock auth or client-only route guards. Verify identity on the server, check group membership and role at every mutation, scope database rows by group, and maintain RLS. Store original media in private buckets. Publish only explicitly approved content. Never expose service keys to client code or commit credentials.

Phase 2 adds authentication and owner invitations; content routes remain shells. Apply migration 0002 only after the first verified owner auth account exists, then bootstrap its group/membership/profile as described in README. Do not assume placeholder content pages implement their eventual feature. Add migrations, integration tests and abuse-case tests as each feature becomes real.
