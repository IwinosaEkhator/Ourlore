export function swipeChapter(startX:number,endX:number,current:number,total:number,threshold=50){
  if(total<=0||Math.abs(endX-startX)<threshold)return current;
  return Math.min(total-1,Math.max(0,current+(endX<startX?1:-1)));
}
export function tapChapter(x:number,width:number,current:number,total:number){
  if(total<=0||width<=0)return current;
  return Math.min(total-1,Math.max(0,current+(x<width/2?-1:1)));
}
