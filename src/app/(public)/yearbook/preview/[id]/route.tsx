import { ImageResponse } from 'next/og';
import { getPublishedGroup,getPublicMemory,sectionVisible } from '@/services/public-yearbook';
export const dynamic='force-dynamic';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  const group=await getPublishedGroup();const {id}=await params;
  const memory=group&&sectionVisible(group,'memories')?await getPublicMemory(group,id):null;
  if(!memory)return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  return new ImageResponse(<div style={{width:'100%',height:'100%',background:'#263b35',color:'#fff8ef',display:'flex',flexDirection:'column',justifyContent:'center',padding:70,fontFamily:'Georgia'}}><div style={{fontSize:28,color:'#e2b498'}}>ourlore.</div><div style={{fontSize:76,marginTop:50,maxWidth:1000}}>{memory.title}</div><div style={{fontSize:27,marginTop:42}}>{group!.name}</div></div>,{width:1200,height:630,headers:{'Cache-Control':'private, no-store'}});
}
