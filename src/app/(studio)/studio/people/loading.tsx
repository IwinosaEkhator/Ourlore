export default function Loading() {
  return <main className="max-w-5xl pb-20" aria-label="Loading friend profiles"><div className="my-6 h-14 w-48 animate-pulse rounded bg-[#e6d9c9]"/><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[1,2,3].map(n=><div key={n} className="paper-card h-52 animate-pulse p-6"><div className="size-20 rounded-full bg-[#e6d9c9]"/><div className="mt-5 h-5 w-32 rounded bg-[#e6d9c9]"/></div>)}</div></main>;
}
