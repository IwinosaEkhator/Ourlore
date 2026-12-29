export const PHOTO_MAX_BYTES=5*1024*1024;
export const VIDEO_MAX_BYTES=50*1024*1024;
export function detectMedia(bytes:Uint8Array):'image/jpeg'|'image/png'|'image/webp'|'video/mp4'|'video/webm'|null {
  if (bytes.length<16) return null;
  if (bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return 'image/jpeg';
  if ([137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)) return 'image/png';
  const ascii=(from:number,to:number)=>String.fromCharCode(...bytes.slice(from,to));
  if (ascii(0,4)==='RIFF' && ascii(8,12)==='WEBP') return 'image/webp';
  if (ascii(4,8)==='ftyp') return 'video/mp4';
  if ([0x1a,0x45,0xdf,0xa3].every((v,i)=>bytes[i]===v)) return 'video/webm';
  return null;
}
export function isValidMediaSize(kind:'photo'|'video',size:number,maxVideo=VIDEO_MAX_BYTES) {
  return size>0 && size<=(kind==='photo'?PHOTO_MAX_BYTES:maxVideo);
}
export function plausibleVideoContainer(bytes:Uint8Array,mime:string) {
  if(mime==='video/mp4') {
    if(bytes.length<32 || String.fromCharCode(...bytes.slice(4,8))!=='ftyp')return false;
    const boxSize=new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0);
    const brand=String.fromCharCode(...bytes.slice(8,12));
    return boxSize>=16 && boxSize<=bytes.length && /^[a-zA-Z0-9 ]{4}$/.test(brand) && bytes.length>boxSize+8;
  }
  if(mime==='video/webm') {
    return bytes.length>32 && [0x1a,0x45,0xdf,0xa3].every((v,i)=>bytes[i]===v)
      && new TextDecoder().decode(bytes.slice(0,Math.min(512,bytes.length))).includes('webm');
  }
  return false;
}
