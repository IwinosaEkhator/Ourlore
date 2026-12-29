import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { saveProfile } from '@/features/profile/actions';
import { SubmitButton } from '@/components/submit-button';
import { FormMessage } from '@/components/auth-panel';
import { MediaFormGuard } from '@/components/media-form-guard';
import { DatePicker } from '@/components/date-picker';
import { Dropdown } from '@/components/dropdown';
export default async function Page({ searchParams }: { searchParams: Promise<{notice?:string;error?:string}> }) {
  const { user } = await requireStudioMembership();
  const db = await createSupabaseServerClient();
  const { data: p } = await db.from('profiles').select('display_name,nickname,biography,birthday,favourite_memory,personal_quote,yearbook_visible,birthday_visible,public_name_preference').eq('user_id',user.id).single();
  const { notice,error } = await searchParams;
  return <main className="max-w-2xl pb-20"><p className="eyebrow">SETTINGS / MY PROFILE</p><h1 className="my-6 text-5xl">Your story.</h1><FormMessage notice={notice} error={error}/><form action={saveProfile} className="paper-card space-y-5 p-6 font-sans text-sm"><input type="hidden" name="source" value="settings" />
    {([['display_name','Display name',80],['nickname','Nickname',50],['biography','Short biography',500],['favourite_memory','Favourite memory',500],['personal_quote','Personal quote',240]] as const).map(([key,label,max]) => <label className="block" key={key}>{label}<input className="field mt-2" name={key} defaultValue={p?.[key] ?? ''} maxLength={max} required={key==='display_name'}/></label>)}
    <DatePicker name="birthday" label="Birthday (optional)" defaultValue={p?.birthday ?? ''}/>
    <label className="block">Profile picture<input className="field mt-2" type="file" name="avatar" accept="image/jpeg,image/png,image/webp"/></label><label className="flex gap-2"><input type="checkbox" name="remove_avatar"/>Remove current picture</label><label className="block">Profile cover<input className="field mt-2" type="file" name="cover" accept="image/jpeg,image/png,image/webp"/></label><label className="flex gap-2"><input type="checkbox" name="remove_cover"/>Remove current cover</label>
    <label className="flex gap-2"><input type="checkbox" name="yearbook_visible" defaultChecked={p?.yearbook_visible ?? false}/>Show my profile in the public yearbook</label><label className="flex gap-2"><input type="checkbox" name="birthday_visible" defaultChecked={p?.birthday_visible ?? false}/>Show my birthday in the public yearbook</label>
    <Dropdown name="public_name_preference" label="Public name" defaultValue={p?.public_name_preference ?? 'display_name'} options={[{value:'display_name',label:'Display name'},{value:'nickname',label:'Nickname'}]}/><MediaFormGuard/><SubmitButton pendingLabel="Saving profile…">Save profile</SubmitButton>
  </form></main>;
}
