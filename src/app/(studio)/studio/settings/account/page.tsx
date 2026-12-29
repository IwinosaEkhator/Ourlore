import { requireStudioMembership } from '@/lib/auth';
import { signOut } from '@/features/auth/actions';
import { SubmitButton } from '@/components/submit-button';
export default async function Page() { const {user}=await requireStudioMembership(); return <main className="max-w-2xl pb-20"><p className="eyebrow">SETTINGS / ACCOUNT</p><h1 className="my-6 text-5xl">Account and security.</h1><div className="paper-card p-6 font-sans"><p>Signed in as {user.email}</p><form action={signOut} className="mt-6"><SubmitButton className="button button-outline">Sign out</SubmitButton></form></div></main>; }
