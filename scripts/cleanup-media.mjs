import nextEnv from '@next/env';
import { createClient } from '@supabase/supabase-js';
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Supabase server credentials required');
const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const buckets=['memory-originals','memory-previews','yearbook-copies','recap-audio'];
const cutoff=Date.now()-24*60*60*1000;
let removed=0,failed=0;
try {
async function remove(bucket,path) {
  const {error}=await admin.storage.from(bucket).remove([path]);
  if (error) {failed++;await admin.from('media_cleanup_queue').upsert({bucket,storage_path:path,attempts:1},{onConflict:'bucket,storage_path'});return false;}
  removed++;await admin.from('media_cleanup_queue').delete().eq('bucket',bucket).eq('storage_path',path);return true;
}
const {data:queued,error:queueError}=await admin.from('media_cleanup_queue').select('bucket,storage_path,attempts').order('created_at').limit(500);
if (queueError) throw queueError;
for (const item of queued??[]) {
  if (!buckets.includes(item.bucket)) continue;
  const {error}=await admin.storage.from(item.bucket).remove([item.storage_path]);
  if (error) {failed++;await admin.from('media_cleanup_queue').update({attempts:item.attempts+1}).eq('bucket',item.bucket).eq('storage_path',item.storage_path);}
  else {removed++;await admin.from('media_cleanup_queue').delete().eq('bucket',item.bucket).eq('storage_path',item.storage_path);}
}
const {data:expired,error:intentError}=await admin.from('media_upload_intents').select('id,original_path,finalized_at').lt('created_at',new Date(cutoff).toISOString()).limit(500);
if (intentError) throw intentError;
for (const intent of expired??[]) {
  if (!intent.finalized_at) {
    const {data:record,error:lookupError}=await admin.from('media_items').select('id').eq('original_path',intent.original_path).maybeSingle();
    if (lookupError) {failed++;continue;}
    if (!record) await remove('memory-originals',intent.original_path);
  }
  await admin.from('media_upload_intents').delete().eq('id',intent.id);
}
// Scan only files older than a day. A live upload never gets removed mid-flight.
for (const bucket of buckets.filter(name=>name!=='recap-audio')) {
  const {data:groups,error:groupError}=await admin.storage.from(bucket).list('',{limit:1000});
  if (groupError) {failed++;continue;}
  for (const group of groups??[]) {
    if (!/^[a-f0-9-]{36}$/i.test(group.name)) continue;
    const {data:albums}=await admin.storage.from(bucket).list(group.name,{limit:1000});
    for (const album of albums??[]) {
      if (!/^[a-f0-9-]{36}$/i.test(album.name)) continue;
      const {data:mediaDirs}=await admin.storage.from(bucket).list(`${group.name}/${album.name}`,{limit:1000});
      for (const directory of mediaDirs??[]) {
        if (!/^[a-f0-9-]{36}$/i.test(directory.name)) continue;
        const prefix=`${group.name}/${album.name}/${directory.name}`;
        const {data:files}=await admin.storage.from(bucket).list(prefix,{limit:10});
        for (const file of files??[]) {
          if (!file.id || !file.created_at || new Date(file.created_at).getTime()>cutoff) continue;
          const path=`${prefix}/${file.name}`;
          const column=bucket==='memory-originals'?'original_path':bucket==='memory-previews'?'preview_path':'public_path';
          const {data:record,error}=await admin.from('media_items').select('id').eq(column,path).maybeSingle();
          if (error) {failed++;continue;}
          if (!record) await remove(bucket,path);
        }
      }
    }
  }
}
const {data:audioGroups,error:audioListError}=await admin.storage.from('recap-audio').list('',{limit:1000});
if(audioListError)failed++;
for(const group of audioGroups??[]){
  if(!/^[a-f0-9-]{36}$/i.test(group.name))continue;
  const {data:years}=await admin.storage.from('recap-audio').list(group.name,{limit:1000});
  for(const year of years??[]){if(!/^\d{4}$/.test(year.name))continue;
    const {data:files}=await admin.storage.from('recap-audio').list(`${group.name}/${year.name}`,{limit:1000});
    for(const file of files??[]){if(!file.id||!file.created_at||new Date(file.created_at).getTime()>cutoff)continue;
      const path=`${group.name}/${year.name}/${file.name}`;
      const {data:recap,error}=await admin.from('yearly_recaps').select('id').eq('group_id',group.name).eq('year',Number(year.name)).eq('audio_path',path).maybeSingle();
      if(error){failed++;continue;}if(!recap)await remove('recap-audio',path);
    }
  }
}
console.log(`Media cleanup: ${removed} removed; ${failed} failed (queued for retry).`);
if (failed) process.exitCode=1;
} catch (error) {
  const message=error instanceof Error ? error.message : String(error?.message??error);
  console.error(message.includes('fetch failed')
    ? 'Media cleanup could not reach Supabase. Check NEXT_PUBLIC_SUPABASE_URL and DNS/network access, then retry.'
    : `Media cleanup stopped: ${message}`);
  process.exitCode=1;
}
