import test from 'node:test';
import assert from 'node:assert/strict';
import { detectMedia,isValidMediaSize } from '../src/features/media/validation.ts';
import { canEditAlbum,canContributeMedia,canEditMedia } from '../src/lib/memory-access.ts';
test('media signature validation rejects executable and mismatched content',()=>{
  assert.equal(detectMedia(new Uint8Array([0x4d,0x5a,0,0,0,0,0,0,0,0,0,0,0,0,0,0])),null);
  assert.equal(detectMedia(new Uint8Array([255,216,255,0,0,0,0,0,0,0,0,0,0,0,0,0])),'image/jpeg');
  assert.equal(detectMedia(new Uint8Array([0,0,0,20,102,116,121,112,105,115,111,109,0,0,0,0])),'video/mp4');
});
test('upload caps enforce photo and video sizes',()=>{
  assert.equal(isValidMediaSize('photo',0),false);
  assert.equal(isValidMediaSize('photo',5*1024*1024),true);
  assert.equal(isValidMediaSize('photo',5*1024*1024+1),false);
  assert.equal(isValidMediaSize('video',50*1024*1024+1),false);
});
test('contributors cannot edit album or another uploader media',()=>{
  assert.equal(canContributeMedia(true,'group-a','group-a'),true);
  assert.equal(canContributeMedia(true,'group-a','group-b'),false);
  assert.equal(canEditAlbum('friend','creator',true),false);
  assert.equal(canEditMedia('friend','uploader',true),false);
  assert.equal(canEditAlbum('creator','creator',false),false);
});
