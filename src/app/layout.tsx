import type { Metadata } from 'next';
import { PUBLIC_SITE_ORIGIN } from '@/lib/public-site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(PUBLIC_SITE_ORIGIN),
  applicationName: 'ClearSquare',
  title: 'ClearSquare | Interactive plot maps for land developers',
  description: 'Interactive plot maps, live availability and buyer enquiries for land developers.',
  // Public marketing pages opt in individually.
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
