import Link from 'next/link';
export function CollectionPage({title,description}:{title:string;description:string}) {
  return <main className="yearbook-content min-h-[55vh] py-16 md:py-24"><p className="eyebrow">{title === 'People' ? 'Our people' : 'The OurLore yearbook'}</p><h1 className="editorial-heading my-6">{title === 'People' ? 'The people behind it all.' : title}</h1><p className="muted max-w-xl font-sans text-base">{description}</p><div className="empty-frame mt-10"><h2 className="text-3xl">More good days to come.</h2><p className="mt-3 font-sans text-sm">Nothing has been published here yet.</p><Link href="/" className="mt-5 inline-block font-sans text-sm underline">Back home</Link></div></main>;
}
