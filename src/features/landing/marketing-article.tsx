import { BrandLogo } from '@/components/brand-logo';
import { CRYSTAL_CITY_DEMO_PATH } from '@/lib/public-site';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { freePreviewUrl } from './content';
import { landingFont } from './font';
import s from './landing.module.css';
import { MarketingAnalytics } from './marketing-analytics';
import article from './marketing-article.module.css';

export function MarketingArticle({
  title,
  intro,
  introSection,
  image,
  previewUrl = freePreviewUrl,
  children,
}: {
  title: string;
  intro: string;
  introSection: string;
  image: { src: string; width: number; height: number; alt: string; caption: string };
  previewUrl?: string;
  children: ReactNode;
}) {
  return (
    <div className={`${s.page} ${landingFont.variable}`}>
      <header className={s.header}>
        <div className={s.headerInner}>
          <a className={s.brand} href="/" aria-label="ClearSquare home">
            <BrandLogo />
            ClearSquare
          </a>
          <a className={s.signIn} href="/#pricing">
            See pricing <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </div>
      </header>
      <main className={s.main}>
        <article>
          <div className={s.intro}>
            <header className={article.hero} data-analytics-section={introSection}>
              <div>
                <h1>{title}</h1>
                <p>{intro}</p>
                <div className={s.actions}>
                  <a className={s.button} href={previewUrl} data-analytics-event="whatsapp_click">
                    Get your free preview <ArrowRight size={16} aria-hidden="true" />
                  </a>
                  <a
                    className={s.link}
                    href={CRYSTAL_CITY_DEMO_PATH}
                    data-analytics-event="demo_walkthrough_open"
                  >
                    See Crystal City demo <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                </div>
              </div>
              <figure>
                <Image
                  src={image.src}
                  width={image.width}
                  height={image.height}
                  sizes="(max-width: 760px) 90vw, (max-width: 1200px) 47vw, 610px"
                  alt={image.alt}
                  loading="eager"
                />
                <figcaption>{image.caption}</figcaption>
              </figure>
            </header>
          </div>
          <div className={article.content}>{children}</div>
        </article>
      </main>
      <MarketingAnalytics />
    </div>
  );
}
