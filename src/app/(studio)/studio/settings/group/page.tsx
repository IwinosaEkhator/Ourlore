import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { saveGroup } from '@/features/group/actions';
import { SubmitButton } from '@/components/submit-button';
import { FormMessage } from '@/components/auth-panel';
import { MediaFormGuard } from '@/components/media-form-guard';
export default async function Page({searchParams}:{searchParams:Promise<{notice?:string;error?:string}>}) {
  const {membership}=await requireStudioMembership();
  const db=await createSupabaseServerClient();
  const {data:g}=await db.from('groups').select('name,description,motto,yearbook_title,welcome_message,theme_primary,theme_secondary,anniversary,portrait_position,yearbook_published,portrait_publish_consent').eq('id',membership.group_id).single();
  const {notice,error}=await searchParams;
  return <main className="max-w-2xl pb-20"><p className="eyebrow">SETTINGS / GROUP APPEARANCE</p><h1 className="my-6 text-5xl">Your group.</h1><FormMessage notice={notice} error={error}/>{membership.role !== 'owner' ? <p className="paper-card p-6">The owner manages group appearance and publishing.</p> : <form action={saveGroup} className="paper-card space-y-5 p-6 font-sans text-sm">
    {([['name','Group name',120],['description','Description',1000],['motto','Motto',240],['yearbook_title','Yearbook title',120],['welcome_message','Welcome message',1000]] as const).map(([key,label,max])=><label className="block" key={key}>{label}<input className="field mt-2" name={key} defaultValue={g?.[key] ?? ''} maxLength={max} required={key==='name'}/></label>)}
    <div className="grid gap-4 sm:grid-cols-2">{(['theme_primary','theme_secondary'] as const).map(key=><label key={key}>{key==='theme_primary'?'Primary colour':'Secondary colour'}<input className="field mt-2" type="color" name={key} defaultValue={g?.[key] ?? (key==='theme_primary'?'#b65c42':'#263b35')}/></label>)}</div>
    <label className="block">Group anniversary<input className="field mt-2" type="date" name="anniversary" defaultValue={g?.anniversary ?? ''}/></label>{(['logo','cover','portrait'] as const).map(key=><div key={key}><label className="block">{key==='portrait'?'Group portrait':`Group ${key}`}<input className="field mt-2" type="file" name={key} accept="image/jpeg,image/png,image/webp"/></label><label className="flex gap-2"><input type="checkbox" name={`remove_${key}`}/>Remove current {key}</label></div>)}
    <label className="block">Portrait vertical position<input className="w-full" type="range" min="0" max="100" name="portrait_position" defaultValue={g?.portrait_position ?? 50}/></label><label className="flex gap-2"><input type="checkbox" name="yearbook_published" defaultChecked={g?.yearbook_published ?? false}/>Publish group yearbook</label><label className="flex gap-2"><input type="checkbox" name="portrait_publish_consent" defaultChecked={g?.portrait_publish_consent ?? false}/>Allow group portrait on public yearbook</label><MediaFormGuard/><SubmitButton pendingLabel="Saving group…">Save group</SubmitButton>
  </form>}</main>;
}
