import Link from 'next/link';

const links = [
  ['Memories', '/memories'],
  ['Photos', '/photos'],
  ['Videos', '/videos'],
  ['People', '/people'],
  ['2026 recap', '/recap/2026'],
] as const;
export function SiteNav() {
  return (
    <header className="shell flex flex-wrap items-center justify-between gap-5 border-b border-[#d9cfc0] py-6">
      <Link href="/" className="text-3xl tracking-[-.08em]">
        ourlore<span className="text-[#a35d41]">.</span>
      </Link>
      <nav
        aria-label="Public navigation"
        className="flex flex-wrap gap-5 font-sans text-xs uppercase tracking-widest"
      >
        {links.map(([name, href]) => (
          <Link className="navlink" key={href} href={href}>
            {name}
          </Link>
        ))}
      </nav>
      <Link
        href="/login"
        className="font-sans text-xs uppercase tracking-widest"
      >
        Studio ↗
      </Link>
    </header>
  );
}
