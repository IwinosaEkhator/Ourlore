import Link from 'next/link';
export function CollectionPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <main className="shell min-h-[60vh] py-24">
      <p className="eyebrow">The OurLore yearbook</p>
      <h1 className="display my-8">{title}</h1>
      <p className="muted max-w-xl text-lg">{description}</p>
      <div className="paper-card mt-14 max-w-xl p-10">
        <p className="eyebrow">Nothing published yet</p>
        <p className="mt-4 text-xl">
          The first stories will appear here when the group is ready to share
          them.
        </p>
        <Link href="/" className="button button-outline mt-6">
          Back home
        </Link>
      </div>
    </main>
  );
}
