import type { MetadataRoute } from 'next';
import { cityGuidePath, cityGuides } from '@/features/landing/locations';
import {
  CRYSTAL_CITY_DEMO_PATH,
  LOCATIONS_PATH,
  PDF_PLOT_MAP_GUIDE_PATH,
  PLOT_LAYOUT_SOFTWARE_PATH,
  PLOT_MAPPING_COMPARISON_PATH,
  PUBLIC_SITE_ORIGIN,
  PUNE_PLOT_MAPS_PATH,
  SELL_PLOTS_ONLINE_PATH,
} from '@/lib/public-site';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${PUBLIC_SITE_ORIGIN}/` },
    { url: `${PUBLIC_SITE_ORIGIN}${CRYSTAL_CITY_DEMO_PATH}` },
    { url: `${PUBLIC_SITE_ORIGIN}${PDF_PLOT_MAP_GUIDE_PATH}` },
    { url: `${PUBLIC_SITE_ORIGIN}${PUNE_PLOT_MAPS_PATH}` },
    { url: `${PUBLIC_SITE_ORIGIN}${SELL_PLOTS_ONLINE_PATH}` },
    { url: `${PUBLIC_SITE_ORIGIN}${LOCATIONS_PATH}` },
    { url: `${PUBLIC_SITE_ORIGIN}${PLOT_MAPPING_COMPARISON_PATH}` },
    { url: `${PUBLIC_SITE_ORIGIN}${PLOT_LAYOUT_SOFTWARE_PATH}` },
    ...cityGuides.map(({ slug }) => ({ url: `${PUBLIC_SITE_ORIGIN}${cityGuidePath(slug)}` })),
  ];
}
