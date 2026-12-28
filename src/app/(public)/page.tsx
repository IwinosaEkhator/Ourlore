import Link from 'next/link';
export default function Home() {
  return (
    <main className="shell">
      <section className="grid min-h-[75vh] items-center gap-10 py-20 md:grid-cols-2">
        <div>
          <p className="eyebrow">A year worth remembering · Est. 2026</p>
          <h1 className="display my-9">
            Life happens.
            <br />
            <em className="text-[#a35d41]">Memories stay.</em>
          </h1>
          <p className="muted max-w-md text-lg leading-relaxed">
            The little moments, the big nights, the people who made it all feel
            like ours. Collected here, one story at a time.
          </p>
          <Link className="button mt-10" href="/memories">
            Explore the yearbook <span aria-hidden>↗</span>
          </Link>
        </div>
        <div className="paper-card relative mx-auto flex aspect-[4/5] w-full max-w-md rotate-2 items-end bg-[#d9c2a6] p-8">
          <div className="absolute inset-5 border border-white/60" />
          <p className="relative text-5xl leading-none text-[#332d29]">
            Made for
            <br />
            <em>the good days.</em>
          </p>
        </div>
      </section>
    </main>
  );
}
