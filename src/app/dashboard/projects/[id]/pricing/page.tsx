import Link from 'next/link';
import { ProjectNav } from '@/features/projects/project-nav';
import { PricingManager } from '@/features/inventory/pricing-manager';
import { getPricingWorkspace } from '@/features/inventory/pricing-queries';
import styles from '@/features/dashboard/workspace.module.css';
export default async function PricingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const {
    project,
    canManage,
    result: { plots, prices },
  } = await getPricingWorkspace(id);
  return (
    <>
      <Link href={`/dashboard/projects/${id}`} className={styles.backLink}>
        ← Project overview
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.badge}>Private workspace</span>
        <h1>Pricing</h1>
        <p>{project.name} · INR</p>
        <p className={styles.help}>
          {project.show_prices
            ? 'Saved prices are shown on the buyer page.'
            : 'Buyer price display is off in project settings.'}
        </p>
      </div>
      <ProjectNav id={id} active="pricing" showAnalytics={canManage} />
      {plots.length ? (
        <PricingManager
          key={id}
          projectId={id}
          plots={plots}
          prices={prices}
          canManage={canManage}
        />
      ) : (
        <section className={styles.panel}>
          <h2>Layout preparation comes first</h2>
          <p>
            A validated layout is required for pricing. Sales can view prices after layout review.
          </p>
        </section>
      )}
    </>
  );
}
