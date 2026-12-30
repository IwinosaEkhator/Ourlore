import 'server-only';
import sharp from 'sharp';
import bundledFfmpeg from 'ffmpeg-static';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp,readFile,rm,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createAdminClient } from '@/lib/supabase/admin';

const exec=promisify(execFile);
type Source={id:string;group_id:string;memory_id:string;kind:string;original_path:string;preview_path:string|null};

export async function createPublicCopy(item:Source) {
  const admin=createAdminClient();
  const prefix=`${item.group_id}/${item.memory_id}/${item.id}/`;
  if(!item.original_path.startsWith(prefix)||!item.preview_path?.startsWith(prefix))throw Error('Media path is invalid.');
  const path=`${prefix}public.${randomUUID()}.${item.kind==='photo'?'webp':'mp4'}`;
  let bytes:Buffer;
  if(item.kind==='photo') {
    const {data,error}=await admin.storage.from('memory-previews').download(item.preview_path);
    if(error||!data)throw Error('Photo preview unavailable.');
    bytes=await sharp(await data.arrayBuffer(),{limitInputPixels:40_000_000})
      .rotate().resize(1600,1600,{fit:'inside',withoutEnlargement:true})
      .webp({quality:76}).toBuffer(); // Sharp writes a fresh file without EXIF/GPS.
  } else {
    const binary=process.env.OURLORE_FFMPEG_PATH || bundledFfmpeg;
    if(!binary)throw Error('FFmpeg binary is unavailable on this server.');
    const {data,error}=await admin.storage.from('memory-originals').download(item.original_path);
    if(error||!data)throw Error('Video unavailable.');
    const directory=await mkdtemp(join(tmpdir(),'ourlore-public-'));
    try {
      const input=join(directory,'input');const output=join(directory,'output.mp4');
      await writeFile(input,Buffer.from(await data.arrayBuffer()));
      await exec(binary,['-hide_banner','-loglevel','error','-nostdin','-y','-i',input,'-map','0:v:0','-map','0:a:0?','-map_metadata','-1','-map_chapters','-1','-vf','scale=w=1280:h=720:force_original_aspect_ratio=decrease','-c:v','libx264','-preset','veryfast','-crf','25','-c:a','aac','-b:a','128k','-movflags','+faststart',output],{timeout:120000,maxBuffer:1024*1024});
      bytes=await readFile(output);
    } finally {await rm(directory,{recursive:true,force:true});}
    if(bytes.length>50*1024*1024)throw Error('Public video copy exceeds 50 MB.');
  }
  const {error:uploadError}=await admin.storage.from('yearbook-copies').upload(path,bytes,{contentType:item.kind==='photo'?'image/webp':'video/mp4',cacheControl:'0',upsert:false});
  if(uploadError)throw Error('Public copy upload failed.');
  return path;
}
