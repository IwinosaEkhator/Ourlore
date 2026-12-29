export function StudioPlaceholder({ title }: { title: string }) {
  return (
    <main className="py-16 min-h-[60vh]">
      <p className="eyebrow">YOUR PRIVATE ARCHIVE</p>
      <h1 className="editorial-heading my-6">{title}.</h1>
      <div className="empty-frame max-w-3xl">
        <h2 className="text-3xl">More good days to come.</h2>
        <p className="muted mt-3 font-sans text-sm">Nothing has been added here yet. This section opens in a later phase.</p>
      </div>
    </main>
  );
}
