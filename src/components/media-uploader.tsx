'use client';
import { useEffect,useRef,useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/toast';
import { PHOTO_MAX_BYTES,VIDEO_MAX_BYTES } from '@/features/media/validation';
import { ImagePlus, Film, X } from 'lucide-react';
type Item={id:string;file:File;url:string;progress:number;state:'queued'|'uploading'|'failed'|'done';error?:string;uploadId?:string;signedUrl?:string;stored?:boolean};
async function videoThumbnail(file:File):Promise<{thumbnail:Blob;duration:number}> {
  const video=document.createElement('video');
  video.preload='auto';video.muted=true;video.playsInline=true;
  const url=URL.createObjectURL(file);
  video.src=url;
  try {
    await new Promise<void>((resolve,reject)=>{video.onloadedmetadata=()=>resolve();video.onerror=()=>reject(new Error('Unable to read video metadata'));});
    const duration=Number.isFinite(video.duration)?video.duration:0;
    const seekTo=Math.min(1,Math.max(0,duration/2));
    await new Promise<void>((resolve,reject)=>{
      const timeout=window.setTimeout(()=>reject(new Error('Video preview timed out. Try another file.')),12000);
      const done=()=>{window.clearTimeout(timeout);resolve();};
      video.onerror=()=>{window.clearTimeout(timeout);reject(new Error('Unable to preview video'));};
      if(seekTo===0){video.onloadeddata=done;if(video.readyState>=2)done();}
      else {video.onseeked=done;video.currentTime=seekTo;}
    });
    const canvas=document.createElement('canvas');canvas.width=480;canvas.height=Math.round(480*(video.videoHeight/video.videoWidth))||270;
    canvas.getContext('2d')?.drawImage(video,0,0,canvas.width,canvas.height);
    const thumbnail=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Unable to make thumbnail')),'image/jpeg',.72));
    return {thumbnail,duration};
  } finally {URL.revokeObjectURL(url);video.src='';}
}
export function MediaUploader({memoryId,replaceId}:{memoryId:string;replaceId?:string}) {
  const [items,setItems]=useState<Item[]>([]);
  const [busy,setBusy]=useState(false);
  const [caption,setCaption]=useState('');
  const [groupPicture,setGroupPicture]=useState(false);
  const urls=useRef<string[]>([]);
  const router=useRouter();const toast=useToast();
  useEffect(()=>()=>{urls.current.forEach(URL.revokeObjectURL)},[]);
  useEffect(()=>{
    if(!busy&&!items.some(x=>x.state==='queued'||x.state==='uploading'))return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',warn);
    return()=>window.removeEventListener('beforeunload',warn);
  },[busy,items]);
  function choose(files:FileList|null) {
    if (!files) return;
    const selected=Array.from(files).slice(0,replaceId?1:8);
    const next=selected.map(file=>{const url=URL.createObjectURL(file);urls.current.push(url);return {id:crypto.randomUUID(),file,url,progress:0,state:'queued' as const};});
    setItems(current=>replaceId?next:[...current.filter(x=>x.state!=='done'),...next].slice(0,8));
    if (files.length>(replaceId?1:8)) toast(replaceId?'Choose one replacement file.':'Choose up to eight files at a time.','error');
  }
  async function upload() {
    setBusy(true);
    const pending=items.filter(x=>x.state==='queued'||x.state==='failed');
    let succeeded=0;
    for (const item of pending) {
      const kind=item.file.type.startsWith('image/')?'photo':'video';
      if (item.file.size>(kind==='photo'?PHOTO_MAX_BYTES:VIDEO_MAX_BYTES)) {
        setItems(current=>current.map(x=>x.id===item.id?{...x,state:'failed',error:kind==='photo'?'Photo exceeds 5 MB.':'Video exceeds 50 MB.'}:x));continue;
      }
      try {
        let uploadId=item.uploadId,signedUrl=item.signedUrl,stored=item.stored;
        if(!uploadId||!signedUrl) {
          const response=await fetch(`/api/studio/memories/${memoryId}/media/prepare`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mime:item.file.type,size:item.file.size,replaceId})});
          const result=await response.json();if(!response.ok)throw Error(result.error||'Unable to prepare upload.');
          uploadId=result.id;signedUrl=result.url;
          setItems(current=>current.map(x=>x.id===item.id?{...x,uploadId,signedUrl}:x));
        }
        setItems(current=>current.map(x=>x.id===item.id?{...x,state:'uploading',progress:0}:x));
        if(!stored) {
          await new Promise<void>((resolve,reject)=>{
            const xhr=new XMLHttpRequest();xhr.open('PUT',signedUrl!);xhr.setRequestHeader('Content-Type',item.file.type);
            xhr.upload.onprogress=event=>{if(event.lengthComputable)setItems(current=>current.map(x=>x.id===item.id?{...x,progress:Math.round(event.loaded/event.total*100)}:x));};
            xhr.onload=()=>xhr.status>=200&&xhr.status<300||xhr.status===409?resolve():reject(new Error('Storage upload failed. Retry.'));
            xhr.onerror=()=>reject(new Error('Network error. Retry the upload.'));
            xhr.send(item.file);
          });
          stored=true;
          setItems(current=>current.map(x=>x.id===item.id?{...x,stored:true}:x));
        }
        const body=new FormData();body.append('id',uploadId!);body.append('caption',caption);body.append('group_picture',String(groupPicture));
        if (kind==='video') {const {thumbnail,duration}=await videoThumbnail(item.file);body.append('thumbnail',thumbnail,'thumbnail.jpg');body.append('duration_seconds',String(duration));}
        const final=await fetch(`/api/studio/memories/${memoryId}/media/finalize`,{method:'POST',body});
        const result=await final.json();if(!final.ok)throw Error(result.error||'Unable to finish upload.');
        succeeded++;
        setItems(current=>current.map(x=>x.id===item.id?{...x,state:'done',progress:100}:x));
      } catch(error) {const message=error instanceof Error?error.message:'Upload failed.';const restart=/expired|validation|did not pass|Could not save media|can no longer be replaced/i.test(message);setItems(current=>current.map(x=>x.id===item.id?{...x,state:'failed',error:message,...(restart?{uploadId:undefined,signedUrl:undefined,stored:false}:{})}:x));}
    }
    setBusy(false);
    if (succeeded) {toast(`${succeeded} ${succeeded===1?'file':'files'} added.`);router.refresh();}
  }
  return <section className="paper-card overflow-hidden">
    <div className="border-b border-[var(--line)] bg-[#f1e8da] px-5 py-6 sm:px-8">
      <p className="eyebrow">THE ALBUM</p><h2 className="mt-2 text-3xl sm:text-4xl">Add your photos & videos</h2>
      <p className="muted mt-2 font-sans text-sm">Keep the moments together. Original files stay private to your group.</p>
    </div>
    <div className="p-5 font-sans sm:p-8">
      <label className="flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#bdab98] bg-[#fbf8f2] p-6 text-center transition hover:border-[var(--accent)] hover:bg-[#f5ede3] focus-within:ring-2 focus-within:ring-[var(--accent)]">
        <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-[#e9d9c8] text-[var(--accent)]"><ImagePlus size={24} aria-hidden="true" /></span>
        <span className="font-semibold">Choose photos or videos</span>
        <span className="muted mt-1 text-xs">JPG, PNG, WebP or MP4, WebM · Up to {replaceId?'1 file':'8 files'} at a time</span>
        <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple={!replaceId} onChange={e=>{choose(e.target.files);e.target.value='';}}/>
      </label>
      <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto]">
        <label className="text-sm">Caption for this upload <span className="muted">(optional)</span><input className="field mt-2" maxLength={500} value={caption} onChange={e=>setCaption(e.target.value)} placeholder="A little note about this moment"/></label>
        <label className="flex items-center gap-2 self-end rounded-lg border border-[var(--line)] px-4 py-3 text-sm"><input type="checkbox" checked={groupPicture} onChange={e=>setGroupPicture(e.target.checked)}/> Group picture</label>
      </div>
      {items.length>0 && <ul className="mt-5 grid gap-3 sm:grid-cols-2">{items.map(item=><li className="rounded-lg border border-[var(--line)] bg-white p-3" key={item.id}>
        <div className="flex gap-3">{item.file.type.startsWith('image/')?<img src={item.url} alt="Selected photo preview" className="size-20 rounded object-cover"/>:<div className="flex size-20 items-center justify-center rounded bg-[#21352b] text-white"><Film size={25} aria-label="Video" /></div>}
          <div className="min-w-0 flex-1 text-xs"><div className="flex items-start justify-between gap-2"><p className="truncate font-semibold" title={item.file.name}>{item.file.name}</p>{!busy && item.state!=='done' && <button type="button" className="rounded p-1 hover:bg-[#f1e8da]" aria-label={`Remove ${item.file.name}`} onClick={()=>setItems(current=>current.filter(x=>x.id!==item.id))}><X size={15}/></button>}</div><p className="muted mt-1">{(item.file.size/1024/1024).toFixed(1)} MB · {item.state}</p>{item.error && <p className="mt-1 text-[#a35d41]" role="alert">{item.error}</p>}</div>
        </div>{item.state==='uploading' && <progress className="mt-3 w-full accent-[#a35d41]" value={item.progress} max="100" aria-label={`${item.file.name} upload progress`}/>}</li>)}</ul>}
      <button className="button mt-5 w-full sm:w-auto" type="button" disabled={busy||!items.some(x=>x.state==='queued'||x.state==='failed')} onClick={upload}>{busy?'Uploading…':items.some(x=>x.state==='failed')?'Retry failed uploads':'Upload selected files'}</button>
    </div>
  </section>;
}
