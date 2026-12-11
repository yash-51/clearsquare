import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { whatsAppUrl } from '@/features/landing/content';
import { cityGuidePath, cityGuides, locationsImage } from '@/features/landing/locations';
import { MarketingArticle } from '@/features/landing/marketing-article';
import article from '@/features/landing/marketing-article.module.css';
import {
  LOCATIONS_PATH,
  PDF_PLOT_MAP_GUIDE_PATH,
  PUBLIC_SITE_ORIGIN,
  PUNE_PLOT_MAPS_PATH,
  SELL_PLOTS_ONLINE_PATH,
} from '@/lib/public-site';

export const dynamicParams = false;

export function generateStaticParams() {
  return cityGuides.map(({ slug }) => ({ city: slug }));
}

function getCityGuide(city: string) {
  const guide = cityGuides.find(({ slug }) => slug === city);
  if (!guide) notFound();
  return guide;
}

export async function generateMetadata({
  params,
}: PageProps<'/locations/[city]'>): Promise<Metadata> {
  const { city } = await params;
  const { title, description } = getCityGuide(city);
  const path = cityGuidePath(city);

  return {
    title: `${title} | ClearSquare`,
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: 'ClearSquare',
      type: 'website',
      locale: 'en_IN',
      images: [locationsImage.src],
    },
  };
}

export default async function CityPage({ params }: PageProps<'/locations/[city]'>) {
  const { city } = await params;
  const { name, title, intro, heading, example, checklist, question, answer, reference } =
    getCityGuide(city);
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Locations', path: LOCATIONS_PATH },
    { name, path: cityGuidePath(city) },
  ];
  const breadcrumbData = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: `${PUBLIC_SITE_ORIGIN}${path}`,
    })),
  };

  return (
    <MarketingArticle
      title={title}
      intro={intro}
      introSection={`${city}_intro`}
      image={locationsImage}
      previewUrl={whatsAppUrl(
        `Hi, I’d like a free interactive map preview for a project in ${name}. I’ll attach my plot layout here.`,
      )}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbData).replace(/</g, '\\u003c'),
        }}
      />
      <nav className={article.breadcrumb} aria-label="Breadcrumb">
        <a href={breadcrumbs[0].path}>{breadcrumbs[0].name}</a>
        <span aria-hidden="true">/</span>
        <a href={breadcrumbs[1].path}>{breadcrumbs[1].name}</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{name}</span>
      </nav>
      <section data-analytics-section={`${city}_workflow`}>
        <h2>{heading}</h2>
        <p>{example}</p>
        <p>
          <a href={reference.url}>{reference.label}</a>
        </p>
      </section>
      <section data-analytics-section={`${city}_checklist`}>
        <h2>Prepare your layout for a free preview</h2>
        <ul>
          {checklist.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p>
          <a href={PDF_PLOT_MAP_GUIDE_PATH} data-analytics-event="pdf_guide_open">
            See the layout-to-map process using Crystal City
          </a>
        </p>
      </section>
      <section data-analytics-section={`${city}_faq`}>
        <h2>{question}</h2>
        <p>{answer}</p>
        <p>
          <a href={SELL_PLOTS_ONLINE_PATH}>How to share your plot map and follow up with buyers</a>
        </p>
        {city === 'purandar' && (
          <p>
            <a href={PUNE_PLOT_MAPS_PATH}>See the Crystal City example in Pune district</a>
          </p>
        )}
      </section>
    </MarketingArticle>
  );
}
