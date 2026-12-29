import test from 'node:test';
import assert from 'node:assert/strict';
import { invitationMessage } from '../src/services/invitation-template.ts';

test('invitation has an accessible button, fallback link and plain-text alternative', () => {
  const link = 'https://ourlore.example/invite/abc123';
  const message = invitationMessage(link);
  assert.match(
    message.html,
    /<a href="https:\/\/ourlore\.example\/invite\/abc123"/,
  );
  assert.match(message.html, /copy this link/i);
  assert.match(message.text, /https:\/\/ourlore\.example\/invite\/abc123/);
  assert.match(message.html, /expires in seven days/i);
});

test('dynamic link is HTML escaped in both visible text and attributes', () => {
  const message = invitationMessage('https://example.test/invite/token?x="<&');
  assert.doesNotMatch(message.html, /x="<&/);
  assert.match(message.html, /x=&quot;&lt;&amp;/);
});
