import type { Metadata } from 'next';
import { buyerMap, launchOffer } from '@/features/landing/content';
import { MarketingArticle } from '@/features/landing/marketing-article';
import {
  CRYSTAL_CITY_DEMO_PATH,
  PDF_PLOT_MAP_GUIDE_PATH,
  PLOT_LAYOUT_SOFTWARE_PATH,
  PLOT_MAPPING_COMPARISON_PATH,
  PUBLIC_SITE_ORIGIN,
} from '@/lib/public-site';
import styles from './comparison.module.css';

const title = 'Plot mapping software in India compared';
const description =
  'Compare ClearSquare, Plotex, BrickBytes, Plots99 and Spacer Land for live plot availability, WhatsApp sharing, 3D views and project pricing.';
const url = `${PUBLIC_SITE_ORIGIN}${PLOT_MAPPING_COMPARISON_PATH}`;
const image = {
  src: '/landing/buyer-map.webp',
  width: 2100,
  height: 1300,
  alt: 'ClearSquare buyer map for Crystal City Phase 3 with numbered plots and colour-coded availability.',
  caption: 'Crystal City Phase 3, a ClearSquare project in Uruli Dewachi, Pune.',
};

const plotexPricing = 'https://plotex.in/pricing';
const brickBytesPortal = 'https://brickbytes.in/broker-portal';
const brickBytesCommissions = 'https://brickbytes.in/channel-partner-management-software';
const plots99Product = 'https://plots99.com/';
const spacerProduct = 'https://spacer.land/';

export const metadata: Metadata = {
  title: `${title} | ClearSquare`,
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: url },
  openGraph: {
    title,
    description,
    url,
    siteName: 'ClearSquare',
    type: 'article',
    locale: 'en_IN',
    images: [image.src],
  },
};

export default function PlotMappingComparisonPage() {
  const organisation = { '@type': 'Organization', name: 'ClearSquare', url: PUBLIC_SITE_ORIGIN };
  const article = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    url,
    mainEntityOfPage: url,
    headline: title,
    description,
    image: `${PUBLIC_SITE_ORIGIN}${image.src}`,
    inLanguage: 'en-IN',
    author: organisation,
    publisher: organisation,
    citation: [
      `${PUBLIC_SITE_ORIGIN}${CRYSTAL_CITY_DEMO_PATH}`,
      plotexPricing,
      brickBytesPortal,
      brickBytesCommissions,
      plots99Product,
      spacerProduct,
    ],
  };

  return (
    <MarketingArticle
      title={title}
      intro={`ClearSquare turns a plot layout PDF into a mobile buyer map with live availability and plot-specific enquiries. For one project of up to 100 plots, the launch offer is ${launchOffer.price} one-time. Compare Plotex and Spacer Land for 3D presentation, BrickBytes for broker-led bookings, and Plots99 for multi-phase inventory.`}
      introSection="plot_mapping_comparison_intro"
      image={image}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(article).replace(/</g, '\\u003c') }}
      />
      <section data-analytics-section="plot_mapping_comparison_table">
        <p className={styles.byline}>
          By ClearSquare · Vendor pages checked <time dateTime="2026-11-29">29 November 2026</time>
        </p>
        <h2>Which plot mapping tool fits your sales workflow?</h2>
        <p>
          ClearSquare publishes this comparison. We used our Crystal City project to show the
          ClearSquare workflow and each vendor’s own product pages to verify the listed features.
        </p>
        <table className={styles.table} aria-label="Plot mapping software by use case">
          <thead>
            <tr>
              <th scope="col">Tool</th>
              <th scope="col">Consider it if you need</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">ClearSquare</th>
              <td>
                A prepared buyer map for one plotted project. Review a private preview before
                sharing the link on WhatsApp, then manage availability and plot-specific enquiries
                from the workspace. <a href="/#pricing">ClearSquare plan and pricing</a>
              </td>
            </tr>
            <tr>
              <th scope="row">Plotex</th>
              <td>
                A shareable 3D viewer built from a 2D plot PDF, with lead capture and project-based
                quotes. <a href={plotexPricing}>Plotex plans and pricing</a>
              </td>
            </tr>
            <tr>
              <th scope="row">BrickBytes</th>
              <td>
                A broker portal with timed plot holds, visit scheduling and lead tracking, or tools
                to manage channel-partner commissions.{' '}
                <a href={brickBytesPortal}>BrickBytes broker portal</a>
                {' · '}
                <a href={brickBytesCommissions}>Commission tools</a>
              </td>
            </tr>
            <tr>
              <th scope="row">Plots99</th>
              <td>
                Interactive 2D and 3D maps with a dashboard for inventory across multiple ventures
                and phases. <a href={plots99Product}>Plots99 product overview</a>
              </td>
            </tr>
            <tr>
              <th scope="row">Spacer Land</th>
              <td>
                A 3D plot viewer with satellite context, GPS navigation and plot zones. Spacer lists
                ₹40,000 plus 18% GST per project, including three years of hosting.{' '}
                <a href={spacerProduct}>Spacer product details and pricing</a>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
      <section data-analytics-section="plot_mapping_comparison_spacer">
        <h2>ClearSquare vs Spacer Land for a plotted development</h2>
        <p>
          Choose ClearSquare if buyers need to shortlist available plots and enquire about a
          specific plot from a WhatsApp link. Consider Spacer if your sales demo needs a 3D
          presentation with satellite context, GPS navigation or grouped plot zones.
        </p>
        <h3>What if your layout PDF is a scan?</h3>
        <p>
          For ClearSquare, send the actual PDF and site pin so we can check the file before
          preparing your preview. Spacer lists DWG and vector PDFs as usable source files and quotes
          ₹10,000 plus GST for CAD conversion when it needs to rebuild a scanned or non-vector
          drawing. <a href={spacerProduct}>Spacer’s source-file requirements</a>
        </p>
      </section>
      <section data-analytics-section="plot_mapping_comparison_crystal_city">
        <h2>What does a ClearSquare buyer map look like?</h2>
        <p>
          ClearSquare converted the Crystal City Phase 3 layout PDF in Uruli Dewachi, Pune, into a
          mobile map with 35 selectable plots. On the live map, search for plot 114 and check its
          900 sq ft area and 36 by 25 ft dimensions. Then find the directions and open the enquiry
          form for that plot.
        </p>
        <p>
          The sales team can mark a plot available, on hold or sold. The developer decides which
          prices to publish. Buyers keep using the same link after those updates. See how{' '}
          <a href={PLOT_LAYOUT_SOFTWARE_PATH}>ClearSquare’s plot layout software</a> works.
        </p>
        <p>
          <a href={buyerMap} data-analytics-event="demo_open">
            Try the live Crystal City buyer map
          </a>
          {' · '}
          <a href={CRYSTAL_CITY_DEMO_PATH} data-analytics-event="demo_walkthrough_open">
            See the Crystal City walkthrough
          </a>
        </p>
      </section>
      <section data-analytics-section="plot_mapping_comparison_demo_checklist">
        <h2>How should you compare plot mapping demos?</h2>
        <p>
          Give each vendor the same layout PDF, entrance pin and three sample plots. Include a
          standard plot, an irregular plot and one already on hold. Ask to see these tasks on a
          phone during the demo.
        </p>
        <ul>
          <li>Open the buyer link from a WhatsApp chat and find all three plots.</li>
          <li>Match each displayed plot number, area and shape against the source layout.</li>
          <li>Change the hold status and reopen the original link to check what buyers see.</li>
          <li>Send a test enquiry and check whether the sales team can see which plot it names.</li>
        </ul>
        <p>
          Ask for a written quote for your plot count that lists setup, taxes, hosting term and the
          price of a future layout revision. If bookings matter, ask the vendor to demonstrate the
          exact hold, payment or broker workflow you use.
        </p>
      </section>
      <section data-analytics-section="plot_mapping_comparison_questions">
        <h2>Common questions about plot mapping software</h2>
        <h3>How does a PDF plot layout become a link you can share on WhatsApp?</h3>
        <p>
          Send ClearSquare your numbered layout PDF, the site location and any separate sheet for
          plot areas or availability. Review the private preview, then approve the map to get a
          buyer link and QR code.{' '}
          <a href={PDF_PLOT_MAP_GUIDE_PATH} data-analytics-event="pdf_guide_open">
            See the PDF-to-map process
          </a>
          .
        </p>
        <h3>Do buyers need an app to open a ClearSquare map?</h3>
        <p>
          ClearSquare runs in the buyer’s phone browser. Open the WhatsApp link or scan the QR code,
          then tap a plot to check its details.
        </p>
        <h3>Can buyers book or pay through the ClearSquare map?</h3>
        <p>
          Buyers can send an enquiry about a specific plot. Your team handles reservations and
          payments through its existing process.
        </p>
      </section>
    </MarketingArticle>
  );
}
