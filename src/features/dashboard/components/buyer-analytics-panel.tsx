import type { BuyerAnalyticsSummary } from '@/features/viewer/buyer-analytics';
import styles from '@/features/dashboard/workspace.module.css';

export function BuyerAnalyticsPanel({ buyer }: { buyer: BuyerAnalyticsSummary }) {
  const metrics = [
    ['Map visits', buyer.visits],
    ['Visits with a plot opened', buyer.opened_plot],
    ['Visits with an enquiry opened', buyer.opened_enquiry],
    ['Visits that opened WhatsApp', buyer.opened_whatsapp ?? 0],
    ['Visits with a confirmed enquiry', buyer.saved_enquiry],
    [
      'Visits that opened an enquiry without completing it',
      buyer.opened_enquiry - buyer.saved_enquiry,
    ],
    ['Total enquiries saved from buyer maps', buyer.total_enquiries],
  ] as const;

  return (
    <section className={styles.panel}>
      <h2>Public buyer maps</h2>
      <p>A visit covers one project in one browser tab. The WhatsApp count measures opens from the map. Confirmed enquiries are tracked separately.</p>
      <dl className={styles.analyticsMetrics}>
        {metrics.map(([label, count]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{count.toLocaleString('en-IN')}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
