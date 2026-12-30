'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
const links = [['Home','/'],['Memories','/memories'],['Photos','/photos'],['Videos','/videos'],['Our People','/people'],['Year Recap','/recaps']] as const;
export function SiteNav() {
  const pathname=usePathname();
  return <header className="public-header"><Link href="/" className="brand" aria-label="OurLore home">ourlore<span>.</span></Link><nav aria-label="Yearbook navigation" className="public-links">{links.map(([name,href])=>{const active=href==='/'?pathname===href:pathname===href||pathname.startsWith(`${href}/`);return <Link className={`navlink ${active?'public-link-active':''}`} key={href} href={href} aria-current={active?'page':undefined}>{name}</Link>;})}</nav><Link href="/studio" className="studio-entry">Studio <span aria-hidden="true">↗</span></Link></header>;
}
