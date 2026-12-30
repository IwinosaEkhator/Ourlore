import test from 'node:test';
import assert from 'node:assert/strict';
import { formatEmailSender } from '../src/services/email-sender.ts';

test('plain sender address receives the OurLore display name', () => {
  assert.equal(formatEmailSender('hello@example.com'), 'OurLore <hello@example.com>');
});

test('formatted sender is not wrapped a second time', () => {
  assert.equal(formatEmailSender('OurLore <hello@example.com>'), 'OurLore <hello@example.com>');
});
