export function mayPublishAlbum(actorId:string,creatorId:string,groupId:string,targetGroupId:string) {
  return Boolean(actorId&&actorId===creatorId&&groupId===targetGroupId);
}
export function mayPublishMedia(actorId:string,uploaderId:string,groupId:string,targetGroupId:string) {
  return Boolean(actorId&&actorId===uploaderId&&groupId===targetGroupId);
}
export function mayExposePublicMedia(input:{yearbookEnabled:boolean;albumPublic:boolean;mediaPublic:boolean;path:string|null;groupId:string;memoryId:string;mediaId:string}) {
  return input.yearbookEnabled&&input.albumPublic&&input.mediaPublic&&Boolean(input.path?.startsWith(`${input.groupId}/${input.memoryId}/${input.mediaId}/public.`));
}
