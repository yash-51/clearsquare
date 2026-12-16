'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { NavigationHint } from '@/features/dashboard/components/navigation-hint';
import styles from '@/features/dashboard/workspace.module.css';
export function ProjectNavLinks({
  id,
  active,
  showAnalytics,
  showControls,
}: {
  id: string;
  showAnalytics: boolean;
  showControls: boolean;
  active:
    | 'overview'
    | 'files'
    | 'content'
    | 'highlights'
    | 'layout'
    | 'inventory'
    | 'pricing'
    | 'enquiries'
    | 'analytics'
    | 'controls'
    | 'publish'
    | 'settings';
}) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = nav.current;
    const current = element?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!element || !current) return;
    const reveal = () => {
      if (element.scrollWidth <= element.clientWidth) return;
      // Reveal the active tab without moving the page vertically.
      element.scrollLeft =
        current.offsetLeft - element.offsetLeft - (element.clientWidth - current.clientWidth) / 2;
    };
    reveal();
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === element.clientWidth) return;
      width = element.clientWidth;
      reveal();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [id, active, showAnalytics, showControls]);
  return (
    <nav ref={nav} className={styles.projectNav} aria-label="Project sections">
      {[
        ['overview', 'Overview', ''],
        ['files', 'Files', '/files'],
        ['content', 'Amenities & nearby', '/content'],
        ['highlights', 'Project highlights', '/highlights'],
        ['layout', 'Layout', '/layout'],
        ['inventory', 'Availability', '/inventory'],
        ['pricing', 'Pricing', '/pricing'],
        ['enquiries', 'Enquiries', '/enquiries'],
        ...(showAnalytics ? [['analytics', 'Analytics', '/analytics']] : []),
        ...(showControls ? [['controls', 'Controls', '/controls']] : []),
        ['publish', 'Publish', '/publish'],
      ]
        .concat(active === 'settings' ? [['settings', 'Settings', '/edit']] : [])
        .map(([key, label, path]) => (
          <Link
            key={key}
            href={`/dashboard/projects/${id}${path}`}
            prefetch={false}
            aria-current={key === active ? 'page' : undefined}
          >
            {label}
            <NavigationHint />
          </Link>
        ))}
    </nav>
  );
}
