import type { Metadata } from 'next';
import { cityGuidePath, locationGroups, locationsImage } from '@/features/landing/locations';
import { MarketingArticle } from '@/features/landing/marketing-article';
import article from '@/features/landing/marketing-article.module.css';
import { LOCATIONS_PATH, PDF_PLOT_MAP_GUIDE_PATH, PUNE_PLOT_MAPS_PATH } from '@/lib/public-site';

const title = 'Interactive plot maps for land developers across India';
const description =
  'Request an interactive plot map for your project in Pune, Purandar, Nashik, Nagpur, Indore or other markets in India. Share live availability with buyers on WhatsApp.';

export const metadata: Metadata = {
  title: `${title} | ClearSquare`,
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: LOCATIONS_PATH },
  openGraph: { title, description, url: LOCATIONS_PATH, images: [locationsImage.src] },
};

export default function LocationsPage() {
  return (
    <MarketingArticle
      title={title}
      intro="Send us your layout PDF and project location on WhatsApp. We’ll prepare a free preview of the interactive map your buyers could use to check plot sizes and live availability."
      introSection="locations_intro"
      image={locationsImage}
    >
      <section data-analytics-section="locations_markets">
        <h2>Plot map guides by market</h2>
        <div className={article.locationGroups}>
          {locationGroups.map(({ region, guides }) => (
            <div key={region}>
              <h3>{region}</h3>
              <ul>
                {region === 'Maharashtra' && (
                  <li>
                    <a href={PUNE_PLOT_MAPS_PATH}>Pune</a>
                  </li>
                )}
                {guides.map(({ slug, name }) => (
                  <li key={slug}>
                    <a href={cityGuidePath(slug)}>{name}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <section data-analytics-section="locations_prepare_layout">
        <h2>What to include with your layout</h2>
        <p>
          Send a PDF showing plot numbers and roads, an entrance pin, and a plot list if you keep
          sizes or availability in a separate sheet.{' '}
          <a href={PDF_PLOT_MAP_GUIDE_PATH} data-analytics-event="pdf_guide_open">
            See how we turn a layout PDF into a buyer map
          </a>
          .
        </p>
      </section>
    </MarketingArticle>
  );
}
