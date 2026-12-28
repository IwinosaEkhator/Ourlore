import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="shell py-32">
      <p className="eyebrow">404 · Page not found</p>
      <h1 className="my-8 text-6xl">This story isn’t here.</h1>
      <Link className="button" href="/">
        Return home
      </Link>
    </main>
  );
}
