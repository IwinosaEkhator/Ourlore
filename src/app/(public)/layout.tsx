import { SiteNav } from '@/components/site-nav';
export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteNav />
      {children}
      <footer className="shell mt-24 border-t border-[#d9cfc0] py-8 font-sans text-xs uppercase tracking-widest text-[#625f57]">
        OurLore · Made for the good days
      </footer>
    </>
  );
}
