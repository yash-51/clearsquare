import { BrandLogo } from '@/components/brand-logo';
import { buyerMap, freePreviewUrl } from '@/features/landing/content';
import { landingFont } from '@/features/landing/font';
import s from '@/features/landing/landing.module.css';
import { MarketingAnalytics } from '@/features/landing/marketing-analytics';
import {
  CRYSTAL_CITY_DEMO_PATH,
  PDF_PLOT_MAP_GUIDE_PATH,
  PUNE_PLOT_MAPS_PATH,
} from '@/lib/public-site';
import { ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import demo from './demo.module.css';

const title = 'Crystal City Phase 3 Interactive Plot Map Demo | ClearSquare';
const description =
  'See how ClearSquare turned the Crystal City Phase 3 layout in Pune into an interactive map where buyers can explore 35 plots, check availability and send an enquiry.';

export const metadata: Metadata = {
  title,
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: CRYSTAL_CITY_DEMO_PATH },
  openGraph: {
    title,
    description,
    url: CRYSTAL_CITY_DEMO_PATH,
    siteName: 'ClearSquare',
    type: 'website',
    images: ['/landing/buyer-map.webp'],
  },
};

export default function CrystalCityDemoPage() {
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
        <div className={s.intro}>
          <section
            className={demo.demoHero}
            aria-labelledby="demo-heading"
            data-analytics-section="demo_intro"
          >
            <div>
              <p className={demo.demoLocation}>
                <MapPin size={18} aria-hidden="true" /> Uruli Dewachi, Pune
              </p>
              <h1 id="demo-heading">Crystal City Phase 3 interactive plot map</h1>
              <p className={demo.demoIntro}>
                ClearSquare turned the Crystal City site plan into a map buyers can open on their
                phone. Explore 35 plots, check availability and see prices where published before
                planning a site visit.
              </p>
              <div className={s.actions}>
                <a className={s.button} href={buyerMap} data-analytics-event="demo_open">
                  Open the live demo <ArrowRight size={16} aria-hidden="true" />
                </a>
              </div>
            </div>
            <figure className={demo.demoMap}>
              <Image
                src="/landing/buyer-map.webp"
                width={2100}
                height={1300}
                sizes="(max-width: 760px) 90vw, (max-width: 1300px) 52vw, 680px"
                alt="Crystal City buyer map showing numbered plots, roads and colour-coded availability."
                fetchPriority="high"
              />
              <figcaption>Screenshot from the interactive plot map.</figcaption>
            </figure>
          </section>
        </div>
        <section
          className={demo.demoWalkthrough}
          aria-labelledby="walkthrough-heading"
          data-analytics-section="buyer_walkthrough"
        >
          <figure className={demo.demoPlan}>
            <Image
              src="/landing/crystal-city-plan.webp"
              width={922}
              height={1120}
              sizes="(max-width: 420px) 90vw, 330px"
              alt="Illustrated site layout with numbered plots, the access road and the amenities area."
            />
            <figcaption>Illustrated layout of Crystal City Phase 3.</figcaption>
          </figure>
          <div className={demo.demoSteps}>
            <h2 id="walkthrough-heading">What can buyers do on the map?</h2>
            <ol>
              <li>
                <h3>Find a plot</h3>
                <p>Search by plot number or filter by size and availability.</p>
              </li>
              <li>
                <h3>Check the plot details</h3>
                <p>
                  Tap plot 114 to see an example. Its area is 900 sq ft and its dimensions are 36 by
                  25 ft. The live map shows the current status and any price shared by the
                  developer.
                </p>
              </li>
              <li>
                <h3>Get ready for a visit</h3>
                <p>See nearby places, get directions or send an enquiry about a specific plot.</p>
              </li>
            </ol>
          </div>
        </section>
        <section
          className={`${demo.demoSetup} ${demo.demoSteps}`}
          aria-labelledby="project-setup-heading"
          id="project-setup"
          data-analytics-section="project_setup"
        >
          <h2 id="project-setup-heading">From site plan to live buyer map</h2>
          <ol>
            <li>
              <h3>What the developer supplied</h3>
              <p>The Phase 3 plot layout PDF and a marked site location in Uruli Dewachi, Pune.</p>
            </li>
            <li>
              <h3>What ClearSquare prepared</h3>
              <p>
                We mapped 35 selectable parcels, the access roads and the amenities shown on the
                plan, then published a map buyers can open on their phones.
              </p>
            </li>
            <li>
              <h3>What the team can update</h3>
              <p>
                Sales staff can mark plots available, on hold or sold. The developer controls the
                prices shown to buyers. Updates appear at the same project link.
              </p>
            </li>
          </ol>
          <a
            className={s.link}
            href={PDF_PLOT_MAP_GUIDE_PATH}
            data-analytics-event="pdf_guide_open"
          >
            Read the PDF-to-map guide <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <div>
            <a className={s.link} href={PUNE_PLOT_MAPS_PATH}>
              Interactive plot maps for Pune developers{' '}
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        </section>
        <section
          className={demo.demoContact}
          aria-labelledby="demo-contact-heading"
          data-analytics-section="contact"
        >
          <div>
            <h2 id="demo-contact-heading">Have a site plan of your own?</h2>
            <p>Send us your layout on WhatsApp for a free preview of your own buyer map.</p>
          </div>
          <a className={s.button} href={freePreviewUrl} data-analytics-event="whatsapp_click">
            Get your free preview <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </section>
      </main>
      <MarketingAnalytics />
    </div>
  );
}
