'use client';
import { useEffect } from 'react';
import Link from 'next/link';

export default function ErrorPage({error,reset}:{error:Error & {digest?:string};reset:()=>void}) {
  useEffect(()=>{console.error('OurLore page error',error.digest??error.name);},[error]);
  return <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center px-6 py-20 text-center">
    <p className="eyebrow">A PAGE MISSED ITS CUE</p>
    <h1 className="editorial-heading mt-5">Let&apos;s try that again.</h1>
    <p className="muted mt-5 font-sans text-sm">Your changes may not have been saved. Retry the page, or return to Studio.</p>
    <div className="mt-8 flex flex-wrap justify-center gap-3 font-sans text-sm">
      <button type="button" onClick={reset} className="button">Try again</button>
      <Link href="/studio" className="button button-outline">Go to Studio</Link>
    </div>
  </main>;
}
