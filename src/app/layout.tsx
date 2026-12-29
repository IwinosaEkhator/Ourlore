import type { Metadata } from 'next';
import './globals.css';
import { Suspense } from 'react';
import { ToastProvider, QueryToast } from '@/components/toast';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3003'),
  title: { default: 'OurLore', template: '%s · OurLore' },
  description: 'A home for the days worth remembering.',
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>
          <Suspense fallback={null}>
            <QueryToast />
          </Suspense>
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
