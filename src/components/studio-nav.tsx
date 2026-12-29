'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
const links=[['Relive','/studio'],['Memories','/studio/memories'],['Recaps','/studio/recaps'],['People','/studio/people'],['More','/studio/settings']] as const;
export function StudioNav() {
  const pathname=usePathname();
  return <nav aria-label="Studio navigation" className="studio-navigation">{links.map(([label,href])=><Link className={`studio-tab ${pathname===href || (href==='/studio/settings' && (pathname.startsWith('/studio/settings') || pathname.startsWith('/studio/friends') || pathname.startsWith('/studio/publishing'))) ? 'studio-tab-active':''}`} href={href} key={href}>{label}</Link>)}</nav>;
}
