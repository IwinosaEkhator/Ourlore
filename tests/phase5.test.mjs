import test from 'node:test';
import assert from 'node:assert/strict';
import {mayPublishAlbum,mayPublishMedia,mayExposePublicMedia} from '../src/lib/publication-access.ts';

test('only the creator can publish a group-scoped album',()=>{
  assert.equal(mayPublishAlbum('creator','creator','a','a'),true);
  assert.equal(mayPublishAlbum('owner','creator','a','a'),false);
  assert.equal(mayPublishAlbum('creator','creator','a','b'),false);
});
test('another member cannot publish someone else’s upload',()=>{
  assert.equal(mayPublishMedia('uploader','uploader','a','a'),true);
  assert.equal(mayPublishMedia('creator','uploader','a','a'),false);
  assert.equal(mayPublishMedia('uploader','uploader','a','b'),false);
});
test('public delivery requires every gate and a scoped sanitized copy',()=>{
  const approved={yearbookEnabled:true,albumPublic:true,mediaPublic:true,path:'g/m/f/public.copy.webp',groupId:'g',memoryId:'m',mediaId:'f'};
  assert.equal(mayExposePublicMedia(approved),true);
  for(const key of ['yearbookEnabled','albumPublic','mediaPublic'])assert.equal(mayExposePublicMedia({...approved,[key]:false}),false);
  assert.equal(mayExposePublicMedia({...approved,path:'g/m/other/public.copy.webp'}),false);
  assert.equal(mayExposePublicMedia({...approved,path:'g/m/f/original.jpg'}),false);
});
