import Link from 'next/link';
import { requireStudioMembership } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { generateRecap } from '@/features/recaps/actions';
import { SubmitButton } from '@/components/submit-button';
export default async function Page({searchParams}:{searchParams:Promise<{error?:string}>}){
  const {membership}=await requireStudioMembership();const db=await createSupabaseServerClient();const {data}=await db.from('yearly_recaps').select('year,published_at').eq('group_id',membership.group_id).is('person_id',null).order('year',{ascending:false});const {error}=await searchParams;
  return <main className="max-w-4xl py-12"><p className="eyebrow">Studio / Recaps</p><h1 className="editorial-heading my-6">Every year, a story.</h1>{error&&<p role="alert" className="text-red-800">{error}</p>}<form action={generateRecap} className="paper-card mt-8 flex flex-wrap items-end gap-4 p-6 font-sans"><label>Year<input className="field mt-2 block" type="number" name="year" min="1900" max="2200" defaultValue={new Date().getFullYear()} required/></label><SubmitButton>Generate from memories</SubmitButton></form><div className="mt-8 grid gap-4 sm:grid-cols-2">{data?.map(r=><Link key={r.year} className="paper-card p-6" href={`/studio/recaps/${r.year}`}><span className="text-4xl">{r.year}</span><p className="muted mt-2 font-sans text-sm">{r.published_at?'Published':'Private draft'} · Open recap</p></Link>)}</div>{!data?.length&&<p className="empty-frame mt-8">Your recap archive starts with a dated memory.</p>}</main>;
}
