import type { Metadata } from 'next';
import { ArrowUpRight } from 'lucide-react';
import { freePreviewUrl } from '@/features/landing/content';
import s from '@/features/landing/landing.module.css';
import { MarketingArticle } from '@/features/landing/marketing-article';
import article from '@/features/landing/marketing-article.module.css';
import {
  PDF_PLOT_MAP_GUIDE_PATH,
  PLOT_LAYOUT_SOFTWARE_PATH,
  PLOT_MAPPING_COMPARISON_PATH,
  PUNE_PLOT_MAPS_PATH,
  SELL_PLOTS_ONLINE_PATH,
} from '@/lib/public-site';

const title = 'How to sell plots online in India for land developers';
const description =
  'A practical guide for land developers. Share a plot map on WhatsApp, keep availability current and turn plot enquiries into site visits.';
const image = {
  src: '/landing/crystal-city-banner.webp',
  width: 1200,
  height: 800,
  alt: 'Example Crystal City site-board design with a QR code for the interactive plot map.',
  caption: 'Example site-board design for Crystal City. Its QR code opens the live buyer map.',
};

export const metadata: Metadata = {
  title: `${title} | ClearSquare`,
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: SELL_PLOTS_ONLINE_PATH },
  openGraph: {
    title,
    description,
    url: SELL_PLOTS_ONLINE_PATH,
    siteName: 'ClearSquare',
    type: 'article',
    images: [image.src],
  },
};

export default function SellPlotsOnlinePage() {
  return (
    <MarketingArticle
      title={title}
      intro="Start with one live plot map that buyers can open on their phones. Share it wherever your team gets enquiries, keep availability current and follow up with the plot number and a time to visit. Here’s how to set that up for a plotted development."
      introSection="sell_plots_intro"
      image={image}
    >
      <section data-analytics-section="sell_plots_whatsapp">
        <h2>Share your plot layout on WhatsApp and project listings</h2>
        <p>
          Put the map link in your team’s WhatsApp replies and on your project website. When a
          property listing brings in a buyer enquiry, send the same link in your reply. Put the QR
          code on the site board or brochure so buyers can use the same map when they visit.
        </p>
        <h3>A WhatsApp reply your team can use</h3>
        <blockquote>
          Here’s our live layout. Tap any plot to check its size and availability. If one looks
          right, send us the plot number and a day that works for a site visit.
        </blockquote>
      </section>
      <section data-analytics-section="sell_plots_availability">
        <h2>Keep your plot inventory current as buyers enquire</h2>
        <p>
          Give a member of the sales team responsibility for updating plots as they become
          available, go on hold or sell. Check the public map after updating a batch. The developer
          can update published pricing from the workspace, and the link your team already shared
          still works.
        </p>
      </section>
      <section data-analytics-section="sell_plots_follow_up">
        <h2>Follow up on the plot the buyer asked about</h2>
        <p>
          ClearSquare saves plot-specific enquiries with the plot number. Use the workspace to track
          who has been contacted and who has a visit scheduled. Your sales team handles visits,
          bookings and payments through its usual process.
        </p>
        <p>
          See the <a href={PUNE_PLOT_MAPS_PATH}>Crystal City example in Pune</a> for a real project
          buyers can explore before a visit.
        </p>
        <p>
          See how ClearSquare’s <a href={PLOT_LAYOUT_SOFTWARE_PATH}>plot layout software</a> handles
          availability and enquiries, or{' '}
          <a href={PLOT_MAPPING_COMPARISON_PATH}>Compare plot mapping software for developers</a>.
        </p>
      </section>
      <section data-analytics-section="sell_plots_preview">
        <h2>Start with the layout you already have</h2>
        <p>
          Send your latest plot layout and site pin to get a free preview of your project. You can
          review the plot details before deciding to publish.{' '}
          <a href={PDF_PLOT_MAP_GUIDE_PATH} data-analytics-event="pdf_guide_open">
            See how your PDF becomes an interactive map
          </a>
          .
        </p>
        <a
          className={`${s.button} ${article.cta}`}
          href={freePreviewUrl}
          data-analytics-event="whatsapp_click"
        >
          Get your free preview <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </section>
    </MarketingArticle>
  );
}
