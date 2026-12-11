import type { MetadataRoute } from 'next';
import { PUBLIC_SITE_ORIGIN } from '@/lib/public-site';

export default function robots(): MetadataRoute.Robots {
  // Crawlers need access to the response to see its noindex directive.
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${PUBLIC_SITE_ORIGIN}/sitemap.xml`,
  };
}
