import Link from 'next/link';
import { getPublishedGroup, getPublishedPeople,sectionVisible } from '@/services/public-yearbook';
export const dynamic='force-dynamic';
export default async function Page() {
  const group=await getPublishedGroup();
  const people=group&&sectionVisible(group,'people')?await getPublishedPeople(group.id):[];
  return <main className="yearbook-content min-h-[55vh] py-16 md:py-24"><p className="eyebrow">Our people</p><h1 className="editorial-heading my-6">The people behind it all.</h1>{people.length?<div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{people.map(p=><Link href={`/people/${p.id}`} className="public-person-card group" key={p.id}>{p.hasAvatar && <img className="mb-5 size-24 rounded-full object-cover" src={`/yearbook/media/profile/${p.id}`} alt=""/>}<h2 className="text-3xl group-hover:underline">{p.name}</h2>{p.nickname&&p.nickname!==p.name&&<p className="muted mt-1 font-sans text-sm">{p.nickname}</p>}{p.biography && <p className="mt-3 font-sans text-sm">{p.biography}</p>}{p.quote && <p className="mt-4 italic">“{p.quote}”</p>}</Link>)}</div>:<div className="empty-frame mt-10"><h2 className="text-3xl">More good days to come.</h2><p className="mt-3 font-sans text-sm">Nothing has been published here yet.</p></div>}</main>;
}
