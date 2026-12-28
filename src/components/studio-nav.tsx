import Link from 'next/link';
const links = [
  ['Relive', '/studio'],
  ['Memories', '/studio/memories'],
  ['Photos', '/studio/photos'],
  ['Videos', '/studio/videos'],
  ['People', '/studio/people'],
  ['Recaps', '/studio/recaps'],
  ['Publishing', '/studio/publishing'],
  ['Friends', '/studio/friends'],
  ['Settings', '/studio/settings'],
] as const;
export function StudioNav() {
  return (
    <nav
      aria-label="Studio navigation"
      className="flex flex-wrap gap-3 font-sans text-xs uppercase tracking-wider"
    >
      {links.map(([label, href]) => (
        <Link
          className="navlink border border-[#d9cfc0] px-3 py-2"
          href={href}
          key={href}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
