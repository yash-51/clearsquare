import type { Metadata } from 'next';
import { ArrowUpRight } from 'lucide-react';
import { buyerMap, freePreviewUrl, launchOffer } from '@/features/landing/content';
import s from '@/features/landing/landing.module.css';
import { MarketingArticle } from '@/features/landing/marketing-article';
import article from '@/features/landing/marketing-article.module.css';
import {
  PDF_PLOT_MAP_GUIDE_PATH,
  PUNE_PLOT_MAPS_PATH,
  SELL_PLOTS_ONLINE_PATH,
} from '@/lib/public-site';

const title = 'Interactive plot maps for developers in Pune';
const description =
  'Turn your Pune plot layout into an interactive map with live availability and plot enquiries. Explore Crystal City Phase 3 and request a free preview.';
const image = {
  src: '/landing/buyer-map.webp',
  width: 2100,
  height: 1300,
  alt: 'Crystal City Phase 3 plot map with numbered parcels and availability shown by colour.',
  caption: 'Crystal City Phase 3 in Uruli Dewachi, Pune.',
};

export const metadata: Metadata = {
  title: `${title} | ClearSquare`,
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: PUNE_PLOT_MAPS_PATH },
  openGraph: {
    title,
    description,
    url: PUNE_PLOT_MAPS_PATH,
    siteName: 'ClearSquare',
    type: 'website',
    images: [image.src],
  },
};

export default function PunePlotMapsPage() {
  return (
    <MarketingArticle
      title={title}
      intro="ClearSquare builds interactive maps for plotted developments in Pune. Send your layout PDF for a free preview. Once your map is published, buyers can open one link to check plot sizes, prices and live availability before arranging a visit."
      introSection="pune_intro"
      image={image}
    >
      <section data-analytics-section="pune_example">
        <h2>See a real Pune project in action</h2>
        <p>
          Crystal City Phase 3 in Uruli Dewachi has 35 selectable plots. Open plot 114 to see its
          900 sq ft area and 36 by 25 ft dimensions. Then look at the nearby places and site
          directions a buyer can use before visiting.
        </p>
        <p>
          The sales team can mark plots available, on hold or sold as they work through enquiries.
          The developer decides which prices to publish, and buyers can keep using the same link as
          the project changes.
        </p>
        <p>
          <a href={buyerMap} data-analytics-event="demo_open">
            Open the live Crystal City plot map
          </a>
        </p>
      </section>
      <section data-analytics-section="pune_layout_checklist">
        <h2>What to send for your Pune project</h2>
        <ul>
          <li>The latest layout PDF for the phase you’re selling, with plot numbers and roads.</li>
          <li>A map pin for the site and the entrance your sales team uses for visits.</li>
          <li>Your plot sizes and availability, especially if they’re kept in a separate sheet.</li>
        </ul>
        <p>
          Review the plot boundaries, site placement and entrance in your private preview before
          approving publication.{' '}
          <a href={PDF_PLOT_MAP_GUIDE_PATH} data-analytics-event="pdf_guide_open">
            See the PDF-to-map process
          </a>
          .
        </p>
      </section>
      <section data-analytics-section="pune_preview">
        <h2>Preview your layout before publishing</h2>
        <p>
          Send your layout and site pin on WhatsApp. The preview is free, and the launch offer is{' '}
          {launchOffer.price} one-time for publishing and setting up a project with up to 100 plots.
        </p>
        <a
          className={`${s.button} ${article.cta}`}
          href={freePreviewUrl}
          data-analytics-event="whatsapp_click"
        >
          Get your free preview <ArrowUpRight size={16} aria-hidden="true" />
        </a>
        <p>
          <a href={SELL_PLOTS_ONLINE_PATH}>How to share your live plot map and handle enquiries</a>
        </p>
      </section>
    </MarketingArticle>
  );
}
