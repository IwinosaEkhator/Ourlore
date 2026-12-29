import Link from 'next/link';
export function AuthPanel({
  kicker,
  title,
  description,
  children,
}: {
  kicker: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="w-full max-w-lg overflow-hidden rounded-xl border border-[#d9cfc0] bg-[#fffaf1] shadow-[0_18px_60px_#17232118]">
      <div className="bg-[#1b2c22] px-8 py-10 text-[#fffaf1] sm:px-12">
        <p className="eyebrow !text-[#e2ad8b]">{kicker}</p>
        <h1 className="mt-4 text-5xl leading-[.95] tracking-[-.05em] sm:text-6xl">
          {title}
        </h1>
        {description && (
          <p className="mt-5 font-sans text-sm leading-6 text-[#ddd8cb]">
            {description}
          </p>
        )}
      </div>
      <div className="space-y-5 p-8 sm:p-12">{children}</div>
    </section>
  );
}
export function FormMessage({
  error,
  notice,
}: {
  error?: string;
  notice?: string;
}) {
  return error ? (
    <p
      role="alert"
      className="my-6 border-l-4 border-[#a35d41] bg-[#f5e6dc] px-4 py-3 font-sans text-sm leading-6"
    >
      {error}
    </p>
  ) : notice ? (
    <p
      role="status"
      className="my-6 border-l-4 border-[#1b2c22] bg-[#e9efdf] px-4 py-3 font-sans text-sm leading-6"
    >
      {notice}
    </p>
  ) : null;
}
export function AuthLinks() {
  return (
    <p className="font-sans text-sm">
      <Link className="underline underline-offset-4" href="/forgot-password">
        Forgot password?
      </Link>
      <span className="mx-3">·</span>
      <Link className="underline underline-offset-4" href="/">
        Back to yearbook
      </Link>
    </p>
  );
}
