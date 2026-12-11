import { requireAccess } from '@/features/auth/session';
import { BuyerAnalyticsPanel } from '@/features/dashboard/components/buyer-analytics-panel';
import styles from '@/features/dashboard/workspace.module.css';
import { notFound } from 'next/navigation';

export default async function AnalyticsPage() {
  const { supabase, isPlatformAdmin } = await requireAccess();
  if (!isPlatformAdmin) notFound();
  const { data, error } = await supabase.rpc('product_analytics');

  const heading = (
    <div className={styles.pageHeading}>
      <h1>Product analytics</h1>
      <p>Buyer map and developer workspace activity over the last 30 days.</p>
    </div>
  );
  if (error || !data) {
    return (
      <>
        {heading}
        <p className={styles.error}>Product analytics is unavailable right now.</p>
      </>
    );
  }

  const { buyer, workspace } = data;
  const workspaceMetrics = [
    ['Projects created', workspace.projects],
    ['New projects with a prepared layout', workspace.prepared_layout],
    ['New projects that published a map', workspace.published],
    ['Plot availability changes', workspace.availability_changes],
    ['Buyer enquiries with a status update', workspace.followed_up],
  ] as const;

  return (
    <>
      {heading}
      <div className={styles.twoColumns}>
        <BuyerAnalyticsPanel buyer={buyer} />
        <section className={styles.panel}>
          <h2>Developer workspace</h2>
          <p>Layout and publishing counts follow projects created in this period.</p>
          <dl className={styles.analyticsMetrics}>
            {workspaceMetrics.map(([label, count]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{count.toLocaleString('en-IN')}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
