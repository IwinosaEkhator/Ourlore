import { SiteNav } from '@/components/site-nav';
export default function PublicLayout({children}:{children:React.ReactNode}) {
  return <><SiteNav/>{children}<footer className="public-footer"><span className="brand">ourlore<span>.</span></span><span>Life happens. Memories stay.</span><span>Made for the good days.</span></footer></>;
}
