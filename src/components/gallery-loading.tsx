export function GalleryLoading({ title }: { title: string }) {
  return <main className="py-10 pb-24" aria-label={`Loading ${title}`} aria-busy="true">
    <div className="h-3 w-40 animate-pulse rounded bg-[#e6d9c9]" />
    <div className="my-5 h-14 w-48 animate-pulse rounded bg-[#e6d9c9]" />
    <div className="mb-8 h-10 w-full animate-pulse rounded bg-[#e6d9c9]" />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1,2,3,4,5,6].map(index => <div key={index} className="paper-card overflow-hidden"><div className="h-52 animate-pulse bg-[#e6d9c9]"/><div className="m-4 h-5 w-2/3 animate-pulse rounded bg-[#e6d9c9]"/></div>)}</div>
  </main>;
}
