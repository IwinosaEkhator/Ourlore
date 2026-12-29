import Link from 'next/link';
import { requireStudioMembership } from '@/lib/auth';
export default async function Page() {
  const { membership } = await requireStudioMembership();
  const sections = [
    ['My profile', '/studio/settings/profile', 'Your story, pictures and privacy'],
    ['Group appearance', '/studio/settings/group', 'Portrait, colours and publishing'],
    ['Friends and invitations', '/studio/friends', 'Membership and invitations'],
    ['Privacy and publishing', '/studio/settings/profile', 'Your public profile preferences'],
    ['Account and security', '/studio/settings/account', 'Account and session'],
    ['Storage and usage', '/studio/settings/storage', 'Media limits'],
    ['Friendship and traditions', '/studio/friendship', 'Plans, journal, awards and time capsules'],
    ['Notifications', '/studio/notifications', 'Updates and preferences'],
  ];
  return <main className="max-w-4xl pb-20 pt-10"><p className="eyebrow">YOUR PRIVATE ARCHIVE</p><h1 className="editorial-heading my-6">Make it yours.</h1><p className="muted mb-9 font-sans">Personalise your profile, group appearance and privacy settings.</p><div className="grid gap-4 sm:grid-cols-2">{sections.map(([title,href,description]) => <Link className="paper-card p-6" href={href} key={title}><h2 className="text-2xl">{title}</h2><p className="muted mt-2 font-sans text-sm">{description}</p>{title === 'Group appearance' && membership.role !== 'owner' && <small>Owner access</small>}</Link>)}</div></main>;
}
