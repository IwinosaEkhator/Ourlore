import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
export default async function Page() {
  const {membership}=await requireStudioMembership();
  const db=await createSupabaseServerClient();
  const [{data:group},{data:media}]=await Promise.all([
    db.from('groups').select('media_limit_bytes').eq('id',membership.group_id).single(),
    db.from('media_items').select('byte_size,preview_bytes').eq('group_id',membership.group_id).limit(1000),
  ]);
  const used=(media??[]).reduce((sum,item)=>sum+item.byte_size+item.preview_bytes,0);
  const quota=group?.media_limit_bytes??314572800;
  return <main className="max-w-2xl pb-20 pt-10"><p className="eyebrow">SETTINGS / STORAGE</p><h1 className="editorial-heading my-6">Storage and usage.</h1><div className="paper-card p-6 font-sans"><p>{(used/1024/1024).toFixed(1)} MB of {(quota/1024/1024).toFixed(0)} MB used · {media?.length??0} of 500 files</p><progress className="mt-4 w-full" value={Math.min(used,quota)} max={quota} aria-label="Group media storage used"/><p className="mt-5 text-sm">Original photos: up to 5 MB each. Original videos: up to {Math.min(50,Math.max(1,Number(process.env.OURLORE_MAX_VIDEO_MB)||50))} MB each. Compressed viewing copies are stored separately. Originals are preserved until their uploader removes them.</p></div>{membership.role==='owner'&&<div className="paper-card mt-6 p-6 font-sans text-sm"><h2 className="font-serif text-2xl">Keep a copy of your archive.</h2><p className="mt-2">Download group metadata as JSON. Media files are not included; download originals from their album pages too. Keep both copies somewhere private.</p><a className="button button-outline mt-4 inline-flex" href="/api/studio/export">Download archive metadata</a></div>}</main>;
}
