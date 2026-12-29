export function canEditAlbum(userId:string,creatorId:string,activeMember:boolean) {
  return activeMember && userId===creatorId;
}
export function canContributeMedia(activeMember:boolean,memoryGroup:string,memberGroup:string) {
  return activeMember && memoryGroup===memberGroup;
}
export function canEditMedia(userId:string,uploaderId:string,activeMember:boolean) {
  return activeMember && userId===uploaderId;
}
