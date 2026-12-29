import test from 'node:test';import assert from 'node:assert/strict';
import { swipeChapter,tapChapter } from '../src/features/recaps/navigation.ts';
import { detectRecapAudio,validAudioUpload } from '../src/features/recaps/audio-validation.ts';
import { publicRecapMemory } from '../src/features/recaps/statistics.ts';

test('mobile gestures respect thresholds and chapter bounds',()=>{
  assert.equal(swipeChapter(200,120,2,5),3);assert.equal(swipeChapter(120,200,2,5),1);
  assert.equal(swipeChapter(200,165,2,5),2);assert.equal(swipeChapter(200,100,4,5),4);
  assert.equal(tapChapter(20,300,0,5),0);assert.equal(tapChapter(290,300,1,5),2);
});
test('public place names and coordinates need separate consent',()=>{
  const memory={id:'a',title:'A',story:'',starts_at:null,category:'hangout',creator_id:'x',location_name:'Private place',latitude:6.5,longitude:3.4,recap_location_public:true,public_location_name_consent:false};
  assert.equal(publicRecapMemory(memory).location_name,null);assert.equal(publicRecapMemory(memory).latitude,null);
  assert.equal(publicRecapMemory({...memory,public_location_name_consent:true,recap_location_public:false}).location_name,'Private place');
  assert.equal(publicRecapMemory({...memory,public_location_name_consent:true,recap_location_public:false}).latitude,null);
});
test('audio signatures and MIME must agree',()=>{
  const wav=new Uint8Array(20);wav.set([82,73,70,70],0);wav.set([87,65,86,69],8);
  assert.equal(detectRecapAudio(wav),'audio/wav');assert.equal(validAudioUpload(wav,'audio/wav'),true);
  assert.equal(validAudioUpload(wav,'audio/mpeg'),false);assert.equal(detectRecapAudio(new Uint8Array(20)),null);
});
