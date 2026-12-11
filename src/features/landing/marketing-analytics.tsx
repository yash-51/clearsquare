import { PUBLIC_SITE_ORIGIN } from '@/lib/public-site';
import Script from 'next/script';

export type MarketingEvent =
  'demo_walkthrough_open' | 'demo_open' | 'pdf_guide_open' | 'whatsapp_click';

export function MarketingAnalytics() {
  const measurementId = process.env.GOOGLE_ANALYTICS_MEASUREMENT_ID?.trim();
  if (!measurementId || !/^G-[A-Z0-9]+$/.test(measurementId)) return null;

  return (
    <Script id="clearsquare-marketing-analytics" strategy="afterInteractive">
      {`
        if (window.location.origin === ${JSON.stringify(PUBLIC_SITE_ORIGIN)}) {
          window.dataLayer = window.dataLayer || [];
          const gtag = function () { window.dataLayer.push(arguments); };
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', ${JSON.stringify(measurementId)}, {
            allow_google_signals: false,
            allow_ad_personalization_signals: false
          });

          document.addEventListener('click', (event) => {
            const link = event.target instanceof Element
              ? event.target.closest('a[data-analytics-event]')
              : null;
            if (link) {
              const section = link.closest('[data-analytics-section]');
              gtag('event', link.getAttribute('data-analytics-event'), {
                section_name: section?.getAttribute('data-analytics-section')
              });
            }
          }, true);

          document.addEventListener('toggle', (event) => {
            const details = event.target;
            if (details instanceof HTMLDetailsElement && details.open && details.hasAttribute('data-analytics-faq')) {
              gtag('event', 'faq_open', {
                faq_question: details.getAttribute('data-analytics-faq')
              });
            }
          }, true);

          if (typeof IntersectionObserver === 'function') {
            const unseen = new Set(document.querySelectorAll('[data-analytics-section]'));
            const observer = new IntersectionObserver((entries) => {
              for (const entry of entries) {
                if (entry.intersectionRatio < 0.15 || !unseen.delete(entry.target)) continue;
                observer.unobserve(entry.target);
                gtag('event', 'section_view', {
                  section_name: entry.target.getAttribute('data-analytics-section')
                });
              }
            }, { threshold: 0.15 });
            unseen.forEach((section) => observer.observe(section));
          }

          const script = document.createElement('script');
          script.async = true;
          script.src = ${JSON.stringify(`https://www.googletagmanager.com/gtag/js?id=${measurementId}`)};
          document.head.appendChild(script);
        }
      `}
    </Script>
  );
}
