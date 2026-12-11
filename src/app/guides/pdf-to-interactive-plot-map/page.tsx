import { BrandLogo } from '@/components/brand-logo';
import { buyerMap, enquiryUrl } from '@/features/landing/content';
import { landingFont } from '@/features/landing/font';
import s from '@/features/landing/landing.module.css';
import { MarketingAnalytics } from '@/features/landing/marketing-analytics';
import {
  CRYSTAL_CITY_DEMO_PATH,
  PDF_PLOT_MAP_GUIDE_PATH,
  SELL_PLOTS_ONLINE_PATH,
} from '@/lib/public-site';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import guide from './guide.module.css';

const title = 'How to turn a PDF plot layout into an interactive map';
const description =
  'See how ClearSquare turned Crystal City Phase 3 in Pune into a live plot map. Learn what to send, what to check in the preview and how to share the finished map.';
const mapScreenshot = '/landing/buyer-map.webp';

export const metadata: Metadata = {
  title: `${title} | ClearSquare`,
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: PDF_PLOT_MAP_GUIDE_PATH },
  openGraph: {
    title,
    description,
    type: 'article',
    url: PDF_PLOT_MAP_GUIDE_PATH,
    siteName: 'ClearSquare',
    images: [mapScreenshot],
  },
};

const contents = [
  ['checklist', 'What to send'],
  ['plot-boundaries', 'Prepare the plot boundaries'],
  ['review', 'Review the private preview'],
  ['publish', 'Publish and share the map'],
];

export default function PdfPlotMapGuidePage() {
  return (
    <div className={`${s.page} ${landingFont.variable}`}>
      <header className={s.header}>
        <div className={s.headerInner}>
          <a className={s.brand} href="/" aria-label="ClearSquare home">
            <BrandLogo />
            ClearSquare
          </a>
          <a className={s.signIn} href="/#pricing">
            See pricing <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </header>
      <main className={s.main}>
        <article>
          <div className={s.intro}>
            <header className={guide.hero} data-analytics-section="guide_intro">
              <div className={guide.heroCopy}>
                <h1>{title}</h1>
                <p>
                  Start with a clear layout PDF and a site pin. ClearSquare turns the drawing into a
                  map with clickable plots, then sends you a private preview to check before launch.
                  Here’s how that worked for Crystal City Phase 3 in Uruli Dewachi, Pune.
                </p>
                <a className={s.button} href={buyerMap} data-analytics-event="demo_open">
                  Open the Crystal City map <ArrowRight size={16} aria-hidden="true" />
                </a>
              </div>
              <figure className={guide.heroFigure}>
                <Image
                  src={mapScreenshot}
                  width={2100}
                  height={1300}
                  sizes="(max-width: 760px) 90vw, (max-width: 1200px) 44vw, 525px"
                  alt="Interactive Crystal City map with numbered plots and a colour-coded availability legend."
                  loading="eager"
                />
                <figcaption>The finished Crystal City Phase 3 buyer map.</figcaption>
              </figure>
            </header>
          </div>
          <div className={guide.articleLayout}>
            <nav className={guide.contents} aria-label="In this guide">
              <p>In this guide</p>
              <ul>
                {contents.map(([id, label]) => (
                  <li key={id}>
                    <a href={`#${id}`}>{label}</a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className={guide.prose}>
              <section id="checklist" data-analytics-section="guide_checklist">
                <h2>1. Send the latest layout and site pin</h2>
                <p>
                  For Crystal City, the developer supplied the Phase 3 layout PDF and marked the
                  site location. Use this checklist for your project.
                </p>
                <ul>
                  <li>
                    The latest PDF showing plot numbers, plot boundaries, roads and amenities.
                  </li>
                  <li>A map pin for the site and the entrance buyers should use.</li>
                  <li>
                    Plot areas and dimensions, especially if they’re listed in a separate sheet.
                  </li>
                  <li>Current availability and any prices you want buyers to see.</li>
                </ul>
                <p>
                  If labels or boundaries are hard to read, share the original export or a clearer
                  copy.
                </p>
              </section>
              <section id="plot-boundaries" data-analytics-section="guide_prepare">
                <h2>2. Turn the drawing into clickable plots</h2>
                <p>
                  ClearSquare traces the plot boundaries and attaches plot details to each shape.
                  The Crystal City drawing listed 39 plot references. Plots 101–105 shared one
                  boundary, so we kept them together. The result was 35 selectable parcels.
                </p>
                <figure className={guide.plotFigure}>
                  <Image
                    src="/landing/crystal-city-plan.webp"
                    width={922}
                    height={1120}
                    sizes="(max-width: 380px) 90vw, 320px"
                    alt="Illustrated layout showing plots 101–105 as one outlined parcel next to the access road."
                  />
                  <figcaption>
                    The public layout illustration shows how the shared boundary was preserved.
                  </figcaption>
                </figure>
              </section>
              <section id="review" data-analytics-section="guide_review">
                <h2>3. Check the private preview</h2>
                <p>
                  Compare the map with your layout. Check plot numbers, sizes, shared boundaries,
                  access roads and the entrance pin. Confirm which amenities are planned and which
                  are already in place.
                </p>
                <p>
                  Try plot 114 on the Crystal City map. It shows <strong>900 sq ft</strong> and{' '}
                  <strong>36 × 25 ft</strong>. The satellite placement in this demo is labelled
                  approximate.
                </p>
              </section>
              <section id="publish" data-analytics-section="guide_publish">
                <h2>4. Publish one link and keep it current</h2>
                <p>
                  Once you approve the preview, ClearSquare publishes the map. Share the link on
                  WhatsApp or print the QR code on your site board. Buyers can open either on their
                  phones without an account.
                </p>
                <p>
                  Your sales team can mark plots as available, on hold or sold. The developer
                  controls the prices buyers see, and the same link and QR code keep working as the
                  map is updated.
                </p>
                <a href={CRYSTAL_CITY_DEMO_PATH} data-analytics-event="demo_walkthrough_open">
                  See the Crystal City walkthrough
                </a>
                <p>
                  Once your map is live, use this guide to{' '}
                  <a href={SELL_PLOTS_ONLINE_PATH}>sell plots online with one shareable map</a>.
                </p>
              </section>
              <section className={guide.contact} data-analytics-section="guide_contact">
                <h2>Ready to map your project?</h2>
                <p>Send your layout PDF and site pin to discuss the setup with ClearSquare.</p>
                <a className={s.button} href={enquiryUrl} data-analytics-event="whatsapp_click">
                  Talk to ClearSquare on WhatsApp <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              </section>
            </div>
          </div>
        </article>
      </main>
      <MarketingAnalytics />
    </div>
  );
}
