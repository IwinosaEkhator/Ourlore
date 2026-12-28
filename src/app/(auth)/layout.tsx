import Link from 'next/link';
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="shell flex min-h-screen flex-col">
      <header className="py-8">
        <Link href="/" className="text-3xl tracking-[-.08em]">
          ourlore.
        </Link>
      </header>
      <div className="grid flex-1 place-items-center py-8">{children}</div>
      <p className="py-8 text-center font-sans text-xs text-[#625f57]">
        Life happens. Memories stay.
      </p>
    </main>
  );
}
