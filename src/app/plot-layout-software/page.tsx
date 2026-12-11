import type { Metadata } from 'next';
import { buyerMap, launchOffer } from '@/features/landing/content';
import { MarketingArticle } from '@/features/landing/marketing-article';
import {
  PDF_PLOT_MAP_GUIDE_PATH,
  PLOT_LAYOUT_SOFTWARE_PATH,
  PLOT_MAPPING_COMPARISON_PATH,
} from '@/lib/public-site';

const title = 'Plot layout software for land developers';
const description =
  'Turn your PDF site plan into a clickable layout. Manage live plot availability, published prices and enquiries in ClearSquare. Request a free preview.';
const image = {
  src: '/landing/buyer-map.webp',
  width: 2100,
  height: 1300,
  alt: 'Crystal City Phase 3 interactive site plan with numbered plots and colour-coded availability.',
  caption: 'Crystal City Phase 3 in Pune. Buyers can tap any of the 35 plots to see its details.',
};

export const metadata: Metadata = {
  title: `${title} | ClearSquare`,
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: PLOT_LAYOUT_SOFTWARE_PATH },
  openGraph: {
    title,
    description,
    url: PLOT_LAYOUT_SOFTWARE_PATH,
    siteName: 'ClearSquare',
    type: 'website',
    images: [image.src],
  },
};

export default function PlotLayoutSoftwarePage() {
  return (
    <MarketingArticle
      title={title}
      intro="Send us your plot layout PDF and we’ll prepare an interactive site plan for your plotted development. Your sales team manages availability, published prices and plot enquiries in one workspace. Buyers open the live map from a WhatsApp link or QR code."
      introSection="plot_layout_software_intro"
      image={image}
    >
      <section data-analytics-section="plot_layout_software_inventory">
        <h2>Manage plot inventory on a live map</h2>
        <p>
          When a buyer puts plot 114 on hold, your sales team can update the plot’s status in the
          workspace. The buyer map then shows the updated availability to anyone using the original
          link. Update individual plots or change availability in bulk when a group of plots sells.
        </p>
        <p>
          Open the{' '}
          <a href={buyerMap} data-analytics-event="demo_open">
            Crystal City buyer map
          </a>{' '}
          and search for plot 114. That plot shows a 900 sq ft area and 36 × 25 ft dimensions. Its
          enquiry form carries the plot number through to the sales team.
        </p>
      </section>
      <section data-analytics-section="plot_layout_software_setup">
        <h2>Get an interactive site plan from your existing PDF</h2>
        <ol>
          <li>
            Send the latest numbered plot layout, the site pin and any separate plot schedule.
          </li>
          <li>Review plot boundaries, numbers and dimensions on the private preview.</li>
          <li>Approve the layout to get a buyer link and a printable QR code for your project.</li>
        </ol>
        <p>
          Use the{' '}
          <a href={PDF_PLOT_MAP_GUIDE_PATH} data-analytics-event="pdf_guide_open">
            PDF-to-map guide
          </a>{' '}
          to see what to check before publishing.
        </p>
      </section>
      <section data-analytics-section="plot_layout_software_pricing">
        <h2>What does ClearSquare cost for one project?</h2>
        <p>
          The launch offer is {launchOffer.price} one-time for one project of up to 100 plots. It
          includes map preparation, publishing and a handover to your sales team.{' '}
          <a href="/#pricing">See the full plan</a> or{' '}
          <a href={PLOT_MAPPING_COMPARISON_PATH}>compare plot mapping software in India</a>.
        </p>
      </section>
    </MarketingArticle>
  );
}
