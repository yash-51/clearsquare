import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAccess } from '@/features/auth/session';
import { mapPreviewBudget } from '@/features/maps/budget';
import { SatelliteWorkbench } from '@/features/maps/components/satellite-workbench';
import { isGoogleMapsConfigured } from '@/features/maps/server';
import styles from '@/features/dashboard/workspace.module.css';

export default async function SatellitePreviewPage() {
  const context = await requireAccess();
  if (!context.isPlatformAdmin) notFound();
  const budget = await mapPreviewBudget(context.supabase, 'status').catch(() => null);
  return (
    <>
      <Link href="/dashboard/maps" className={styles.backLink}>
        ← Map connection
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.eyebrow}>PLATFORM ADMIN · PRIVATE PREVIEW</span>
        <h1>Explore the site surroundings</h1>
        <p>
          Check Google imagery before geographic placement. This screen does not publish or modify a
          project.
        </p>
      </div>
      <SatelliteWorkbench initialBudget={budget} configured={isGoogleMapsConfigured()} />
    </>
  );
}
