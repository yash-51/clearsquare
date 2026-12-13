import { BrandLogo } from '@/components/brand-logo';
import {
  CRYSTAL_CITY_DEMO_PATH,
  LOCATIONS_PATH,
  PDF_PLOT_MAP_GUIDE_PATH,
  PLOT_LAYOUT_SOFTWARE_PATH,
  PLOT_MAPPING_COMPARISON_PATH,
  PUNE_PLOT_MAPS_PATH,
  SELL_PLOTS_ONLINE_PATH,
} from '@/lib/public-site';
import { ArrowRight, ArrowUpRight, Check, ChevronDown, MapPin } from 'lucide-react';
import localFont from 'next/font/local';
import Image from 'next/image';
import {
  buyerMap,
  enquiryUrl,
  freePreviewUrl,
  launchOffer,
  liveProjects,
  navigation,
  planIncludes,
  projectFeatures,
  projectPlans,
  questions,
  salesFeatures,
  steps,
} from './content';
import { landingFont } from './font';
import s from './landing.module.css';
import type { MarketingEvent } from './marketing-analytics';

const instrumentSerif = localFont({
  src: './fonts/instrument-serif-italic.woff2',
  weight: '400',
  style: 'italic',
  display: 'swap',
  variable: '--landing-serif',
  adjustFontFallback: 'Times New Roman',
});

function Brand() {
  return (
    <a className={s.brand} href="#top" aria-label="ClearSquare home">
      <BrandLogo />
      ClearSquare
    </a>
  );
}

function Action({
  href,
  children,
  analyticsEvent,
  primary = false,
}: {
  href: string;
  children: string;
  analyticsEvent: MarketingEvent;
  primary?: boolean;
}) {
  const Icon = primary ? ArrowRight : ArrowUpRight;
  return (
    <a className={primary ? s.button : s.link} href={href} data-analytics-event={analyticsEvent}>
      {children}
      <Icon size={16} aria-hidden="true" />
    </a>
  );
}

function BuyerMap() {
  return (
    <section
      className={s.buyer}
      id="buyer-map"
      aria-labelledby="buyer-heading"
      data-analytics-section="buyer_map"
    >
      <div className={s.buyerCopy}>
        <p className={s.eyebrow}>Live project demo</p>
        <h2 id="buyer-heading">Crystal City</h2>
        <p className={s.demoLocation}>
          <MapPin size={16} aria-hidden="true" /> Uruli Dewachi, Pune
        </p>
        <p className={s.demoSummary}>
          Tap a plot for its size and price, check availability, or explore nearby places.
        </p>
        <a className={s.link} href={PUNE_PLOT_MAPS_PATH}>
          Plot maps for Pune developers <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
      <figure className={s.mapFrame}>
        <div className={s.planViewport}>
          <Image
            src="/landing/crystal-city-plan.webp"
            width={922}
            height={1120}
            sizes="(max-width: 848px) 212px, (max-width: 1200px) 25vw, 300px"
            alt="Illustrated Crystal City layout with numbered plots, access roads and amenities."
            loading="eager"
          />
        </div>
        <figcaption>
          <span>Phase 3 · Layout preview</span>
          <a
            className={s.mapLink}
            href={buyerMap}
            aria-label="Open the Crystal City live demo"
            data-analytics-event="demo_open"
          >
            Open live demo <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </figcaption>
      </figure>
    </section>
  );
}

function LiveProjects() {
  return (
    <section
      className={s.liveProjects}
      id="live-projects"
      aria-labelledby="live-projects-heading"
      data-analytics-section="live_projects"
    >
      <h2 id="live-projects-heading">Live projects</h2>
      <ul className={s.projectCards}>
        {liveProjects.map(({ name, location, href, thumbnail }) => (
          <li key={href}>
            <a className={s.projectCard} href={href} data-analytics-event="live_project_open">
              <Image className={s.projectThumbnail} src={thumbnail} width={320} height={192}
                alt="" loading="lazy" unoptimized />
              <span className={s.projectCardCopy}>
                <strong>{name}</strong>
                <span>{location}</span>
              </span>
              <ArrowUpRight size={18} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BlogAndGuides() {
  return (
    <section className={s.blog} id="blog" aria-labelledby="blog-heading" data-analytics-section="blog">
      <h2 id="blog-heading">Blog &amp; guides</h2>
      <ul>
        <li><Action href={CRYSTAL_CITY_DEMO_PATH} analyticsEvent="demo_walkthrough_open">
          Crystal City project walkthrough
        </Action></li>
        <li><Action href={PDF_PLOT_MAP_GUIDE_PATH} analyticsEvent="pdf_guide_open">
          How a PDF layout becomes a buyer map
        </Action></li>
        <li><a className={s.link} href={PLOT_MAPPING_COMPARISON_PATH}>
          Compare plot mapping software <ArrowUpRight size={16} aria-hidden="true" />
        </a></li>
      </ul>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className={s.how} id="how-it-works" data-analytics-section="how_it_works">
      <div>
        <p className={s.eyebrow}>How it works</p>
        <h2>From layout to launch.</h2>
        <ol>
          {steps.map(([name, description], index) => (
            <li key={name}>
              <span className={s.stepNumber} aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3>{name}</h3>
                <p>{description}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className={s.guideLinks}>
          <Action href={PDF_PLOT_MAP_GUIDE_PATH} analyticsEvent="pdf_guide_open">
            See how a PDF plot layout becomes an interactive map
          </Action>
          <a className={s.link} href={SELL_PLOTS_ONLINE_PATH}>
            How to sell plots online <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </div>
      <figure className={s.banner}>
        <a
          href={buyerMap}
          aria-label="Open the buyer map linked on the Crystal City banner"
          data-analytics-event="demo_open"
        >
          <img
            src="/landing/crystal-city-banner.webp"
            width={1200}
            height={800}
            alt="Example Crystal City roadside banner with a scannable QR code."
            loading="lazy"
          />
        </a>
        <figcaption>Scan the example banner to open the demo project on your phone.</figcaption>
      </figure>
    </section>
  );
}

function ProjectDetails() {
  return (
    <section
      className={s.projectDetails}
      id="features"
      aria-labelledby="project-details-heading"
      data-analytics-section="features"
    >
      <div className={s.sectionIntro}>
        <h2 id="project-details-heading">Give buyers the full picture.</h2>
      </div>
      <div className={s.featureGroups}>
        {projectFeatures.map(({ title, items, icon: Icon }) => (
          <div className={s.featureGroup} key={title}>
            <h3>
              <Icon size={22} aria-hidden="true" /> {title}
            </h3>
            <ul>
              {items.map((item) => (
                <li key={item}>
                  <Check size={16} aria-hidden="true" /> {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section
      className={s.pricing}
      id="pricing"
      aria-labelledby="pricing-heading"
      data-analytics-section="pricing"
    >
      <div className={s.pricingInner}>
        <p className={s.eyebrow}>Pricing</p>
        <h2 id="pricing-heading">Your complete project plan.</h2>
        <p className={s.pricingSummary}>One-time payment per project. No monthly cost.</p>
        <div className={s.pricingPlans}>
          {projectPlans.map(({ title, price, description, action, featured }) => (
            <article className={featured ? `${s.plan} ${s.primaryPlan}` : s.plan} key={title}>
              <h3>{title}</h3>
              <p className={s.planPrice}>
                <strong>{price}</strong>
                <span>Up to 100 plots</span>
              </p>
              <p className={s.planDescription}>{description}</p>
              <Action primary={featured} href={enquiryUrl} analyticsEvent="whatsapp_click">
                {action}
              </Action>
            </article>
          ))}
        </div>
        <div className={s.pricingIncludes}>
          <h3>Included in your project</h3>
          <ul className={s.planIncludes}>
            {planIncludes.map((item) => (
              <li key={item}>
                <Check size={18} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className={s.footer} data-analytics-section="footer">
      <div className={s.footerContent}>
        <div>
          <Brand />
          <p>Interactive plot maps for land developers.</p>
        </div>
        <nav aria-label="Footer navigation">
          <h2>Product</h2>
          <a href="#live-projects">Live projects</a>
          <a href={PDF_PLOT_MAP_GUIDE_PATH} data-analytics-event="pdf_guide_open">
            PDF-to-map guide
          </a>
          <a href="#how-it-works">How it works</a>
          <a href="#sales">For sales teams</a>
          <a href={PLOT_LAYOUT_SOFTWARE_PATH}>Plot layout software</a>
          <a href="#blog">Blog &amp; guides</a>
          <a href={LOCATIONS_PATH}>Locations</a>
        </nav>
        <nav aria-label="Getting started">
          <h2>Get started</h2>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
          <a href="/login">Sign in</a>
        </nav>
        <div>
          <h2>Contact</h2>
          <Action href={enquiryUrl} analyticsEvent="whatsapp_click">
            Talk to us on WhatsApp
          </Action>
        </div>
      </div>
      <div className={s.footerBottom}>
        <small>© {new Date().getFullYear()} ClearSquare</small>
        <a href="#top">Back to top ↑</a>
      </div>
    </footer>
  );
}

export function LandingPage() {
  return (
    <div className={`${s.page} ${landingFont.variable} ${instrumentSerif.variable}`} id="top">
      <header className={s.header}>
        <div className={s.headerInner}>
          <Brand />
          <nav aria-label="On this page">
            {navigation.map(([label, href]) => (
              <a href={href} key={href}>
                {label}
              </a>
            ))}
          </nav>
          <a className={s.signIn} href="/login">
            Sign in <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </div>
      </header>
      <main className={s.main}>
        <div className={s.intro}>
          <section className={s.hero} aria-labelledby="headline" data-analytics-section="hero">
            <div>
              <p className={s.eyebrow}>Interactive maps for plotted developments</p>
              <h1 id="headline">
                Interactive <mark>plot maps</mark> for land developers
              </h1>
              <div className={s.heroRotation} aria-hidden="true">
                <div className={s.heroPhrases}>
                  <span>Show the site.</span>
                  <span>Share live availability.</span>
                  <span>Get plot enquiries.</span>
                  <span>Show the site.</span>
                </div>
              </div>
            </div>
            <div className={s.heroActions}>
              <p>
                ClearSquare turns your PDF plot layout into an interactive site plan. Share it on
                WhatsApp or with a QR code so buyers can check live plot availability, sizes and
                prices before they visit.
              </p>
              <div className={s.actions}>
                <Action primary href={freePreviewUrl} analyticsEvent="whatsapp_click">
                  Get your free preview
                </Action>
                <Action href={buyerMap} analyticsEvent="demo_open">
                  Explore demo project
                </Action>
              </div>
              <p className={s.previewHint}>Send us your layout on WhatsApp.</p>
              <div className={s.launchOffer}>
                <span className={s.launchOfferLabel}>Launch offer</span>
                <span className={s.launchOfferPrices}>
                  <strong>{launchOffer.price}</strong>
                  <span>
                    <span className="sr-only">Regular price </span>
                    <s>{launchOffer.regularPrice}</s>
                  </span>
                </span>
                <span>one-time</span>
              </div>
              <ul className={s.heroBenefits} role="list">
                <li>
                  <Check size={15} aria-hidden="true" /> Opens straight from WhatsApp
                </li>
                <li>
                  <Check size={15} aria-hidden="true" /> No app to install
                </li>
                <li>
                  <Check size={15} aria-hidden="true" /> No monthly fee
                </li>
              </ul>
            </div>
          </section>
          <LiveProjects />
          <BuyerMap />
        </div>
        <ProjectDetails />
        <Pricing />
        <HowItWorks />
        <section className={s.sales} id="sales" data-analytics-section="sales">
          <div className={s.salesInner}>
            <p className={s.eyebrow}>For sales teams</p>
            <h2>Keep plot availability up to date.</h2>
            <ul className={s.salesList}>
              {salesFeatures.map(([title, body]) => (
                <li key={title}>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </li>
              ))}
            </ul>
            <a className={s.link} href={PLOT_LAYOUT_SOFTWARE_PATH}>
              Explore plot layout software <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        </section>
        <section className={s.faq} id="faq" data-analytics-section="faq">
          <h2>Frequently asked questions</h2>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question} data-analytics-faq={question}>
                <summary>
                  {question}
                  <ChevronDown size={17} aria-hidden="true" />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <BlogAndGuides />
      </main>
      <Footer />
    </div>
  );
}
