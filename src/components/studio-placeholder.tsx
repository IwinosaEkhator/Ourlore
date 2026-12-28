export function StudioPlaceholder({ title }: { title: string }) {
  return (
    <main className="py-12">
      <p className="eyebrow">OurLore Studio</p>
      <h1 className="my-6 text-6xl tracking-tight">{title}</h1>
      <div className="paper-card max-w-2xl p-8">
        <p className="text-xl">This workspace is ready for the next phase.</p>
        <p className="muted mt-3">
          Content tools will appear here as the private archive is built.
        </p>
      </div>
    </main>
  );
}
