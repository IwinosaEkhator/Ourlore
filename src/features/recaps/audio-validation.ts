// Keep the multipart request below Vercel's function body limit.
export const MAX_RECAP_AUDIO_BYTES=4*1024*1024;
export function detectRecapAudio(bytes:Uint8Array):'audio/mpeg'|'audio/wav'|'audio/ogg'|null{
  if(bytes.length<16)return null;
  const text=(a:number,b:number)=>String.fromCharCode(...bytes.slice(a,b));
  if(text(0,4)==='RIFF'&&text(8,12)==='WAVE')return 'audio/wav';
  if(text(0,4)==='OggS')return 'audio/ogg';
  if(text(0,3)==='ID3'||(bytes[0]===0xff&&(bytes[1]&0xe0)===0xe0))return 'audio/mpeg';
  return null;
}
export function validAudioUpload(bytes:Uint8Array,declared:string){return bytes.length>0&&bytes.length<=MAX_RECAP_AUDIO_BYTES&&detectRecapAudio(bytes)===declared;}
