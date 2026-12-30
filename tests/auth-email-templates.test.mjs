import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const folder = new URL('../supabase/email-templates/', import.meta.url);
const subjects = JSON.parse(await readFile(new URL('subjects.json', folder), 'utf8'));

test('every Supabase Auth template has a subject and complete email body', async () => {
  assert.equal(Object.keys(subjects).length, 13);
  for (const [name, subject] of Object.entries(subjects)) {
    assert.ok(subject.length > 8, name);
    const body = await readFile(new URL(`${name}.html`, folder), 'utf8');
    assert.match(body, /^<!doctype html>/i, name);
    assert.match(body, /Life happens\. Memories stay\./, name);
    assert.match(body, /<\/html>\s*$/i, name);
  }
});

test('link emails retain Supabase confirmation URLs for the existing callback', async () => {
  for (const name of ['confirmation', 'recovery', 'invite', 'magic_link', 'email_change']) {
    const body = await readFile(new URL(`${name}.html`, folder), 'utf8');
    assert.match(body, /href="{{ \.ConfirmationURL }}"/, name);
    assert.doesNotMatch(body, /localhost:3000/, name);
  }
  const code = await readFile(new URL('reauthentication.html', folder), 'utf8');
  assert.match(code, /{{ \.Token }}/);
});
