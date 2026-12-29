'use client';
import { useToast } from '@/components/toast';
import { useEffect,useState } from 'react';
export function YearbookShare({path,title}:{path:string;title:string}) {
  const toast=useToast();
  const [url,setUrl]=useState('');
  useEffect(()=>setUrl(new URL(path,window.location.origin).href),[path]);
  async function share(){
    const url=new URL(path,window.location.origin).href;
    try {if(navigator.share)await navigator.share({title,url});else {await navigator.clipboard.writeText(url);toast('Yearbook link copied.');}}
    catch(error){if((error as Error).name!=='AbortError')toast('Could not share this link.','error');}
  }
  async function copy(){try{await navigator.clipboard.writeText(new URL(path,window.location.origin).href);toast('Link copied.');}catch{toast('Could not copy the link.','error');}}
  return <div className="flex flex-wrap gap-3 font-sans text-sm"><button type="button" className="button button-outline" onClick={share}>Share</button><button type="button" className="button button-outline" onClick={copy}>Copy link</button><a className="button button-outline" href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></div>;
}
