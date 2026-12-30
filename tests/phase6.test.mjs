import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeRecap,publicRecapPayload } from '../src/features/recaps/statistics.ts';

const memory=(id,date,location,category='hangout',pin=false)=>({id,title:id,story:'',starts_at:date,location_name:location,latitude:6.5,longitude:3.4,category,creator_id:'creator',recap_location_public:pin});
const media=(id,memory_id,kind)=>({id,memory_id,kind,caption:'',is_group_picture:false,highlight_rank:null,uploader_id:'creator'});
test('year statistics count actual memories, media, places and attendees',()=>{
  const result=summarizeRecap([memory('a','2026-01-02T00:00:00Z','Lagos'),memory('b','2026-01-09T00:00:00Z','lagos'),memory('c','2026-06-01T00:00:00Z','Ibadan','moment')],[media('p','a','photo'),media('v','b','video')],[{memory_id:'a',user_id:'friend'}],[]);
  assert.equal(result.stats.hangouts,2);assert.equal(result.stats.photos,1);assert.equal(result.stats.videos,1);assert.equal(result.stats.places,2);assert.equal(result.stats.mostVisited,'Lagos');assert.equal(result.stats.mostEventfulMonth,'January');assert.equal(result.stats.firstHangout?.id,'a');assert.equal(result.stats.lastHangout?.id,'b');assert.equal(result.stats.friendParticipation,1);assert.equal(result.stats.memoriesContributed,3);assert.equal(result.places[0].latitude,null);
});
test('private recap only includes attended, created or tagged memories',()=>{
  const rows=[memory('a','2026-01-01T00:00:00Z',null),memory('b','2026-02-01T00:00:00Z',null),memory('c','2026-03-01T00:00:00Z',null)];rows.forEach(x=>x.creator_id='someone-else');
  const result=summarizeRecap(rows,[media('tag','b','photo'),media('other','c','photo')],[{memory_id:'a',user_id:'me'}],[{media_id:'tag',user_id:'me'}],'me');
  assert.deepEqual(result.memories.map(x=>x.id),['a','b']);assert.deepEqual(result.media.map(x=>x.id),['tag']);
});
test('pin coordinates require explicit consent',()=>{assert.equal(summarizeRecap([memory('a','2026-01-01T00:00:00Z','Place','hangout',true)],[],[],[]).places[0].latitude,6.5);});
test('public recap payload excludes account identifiers and unapproved location data',()=>{
  const source=summarizeRecap([memory('a','2026-01-01T00:00:00Z',null)],[media('p','a','photo')],[{memory_id:'a',user_id:'private-account'}],[]);
  const payload=publicRecapPayload(source);
  const serialized=JSON.stringify(payload);
  assert.equal(payload.stats.firstHangout?.title,'a');
  assert.equal(serialized.includes('creator_id'),false);
  assert.equal(serialized.includes('uploader_id'),false);
  assert.equal(serialized.includes('private-account'),false);
  assert.equal(serialized.includes('latitude'),false);
});
