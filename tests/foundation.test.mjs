import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = (name) =>
  readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('Studio routes enforce server membership at their shared layout', () => {
  assert.match(
    read('src/app/(studio)/studio/layout.tsx'),
    /await requireStudioMembership\(\)/,
  );
  assert.match(read('src/lib/auth.ts'), /auth\.getUser\(\)/);
  assert.match(read('src/lib/auth.ts'), /status', 'active'/);
});
test('all planned route shells exist', () => {
  for (const route of [
    '(public)/page',
    '(public)/memories/page',
    '(public)/memories/[slug]/page',
    '(public)/photos/page',
    '(public)/videos/page',
    '(public)/people/page',
    '(public)/recap/[year]/page',
    '(auth)/login/page',
    '(auth)/invite/[token]/page',
    ...[
      'page',
      'memories/page',
      'photos/page',
      'videos/page',
      'people/page',
      'recaps/page',
      'publishing/page',
      'settings/page',
    ].map((p) => `(studio)/studio/${p}`),
  ])
    assert.ok(
      existsSync(new URL(`../src/app/${route}.tsx`, import.meta.url)),
      route,
    );
});
test('secrets are not included in example environment', () => {
  assert.doesNotMatch(
    read('.env.example'),
    /SUPABASE_SERVICE_ROLE_KEY=[^\s#]+/,
  );
});
