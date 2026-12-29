export function canOpenCapsule(input:{status:string;opensAt:string;now:number;kind:string;creatorId:string;viewerId:string;recipient:boolean;activeMember:boolean}){
 return input.activeMember&&input.status==='sealed'&&new Date(input.opensAt).getTime()<=input.now&&
 (input.kind==='group'||input.creatorId===input.viewerId||input.recipient);
}
