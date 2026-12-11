import type { Metadata } from 'next';
import { LandingPage } from '@/features/landing/landing-page';
import { MarketingAnalytics } from '@/features/landing/marketing-analytics';
import { PUBLIC_SITE_ORIGIN } from '@/lib/public-site';

const siteName = 'ClearSquare';
const homeUrl = `${PUBLIC_SITE_ORIGIN}/`;

export const metadata: Metadata = {
  title: 'ClearSquare | Interactive plot maps for land developers',
  description:
    'Get a live plot availability map for your plotted development. ClearSquare converts your PDF site plan into one WhatsApp-ready map with plot details and buyer enquiries.',
  robots: { index: true, follow: true },
  alternates: { canonical: homeUrl },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION_TOKEN || undefined },
  openGraph: {
    title: 'ClearSquare | Interactive plot maps for land developers',
    description: 'Share your plot layout, live availability and prices in one buyer link.',
    siteName,
    url: PUBLIC_SITE_ORIGIN,
    type: 'website',
  },
};

export default function HomePage() {
  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: siteName,
    alternateName: new URL(homeUrl).hostname,
    url: homeUrl,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(website).replace(/</g, '\\u003c') }}
      />
      <LandingPage />
      <MarketingAnalytics />
    </>
  );
}
