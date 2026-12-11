import Link from 'next/link';
import { BuyerAnalyticsPanel } from '@/features/dashboard/components/buyer-analytics-panel';
import styles from '@/features/dashboard/workspace.module.css';
import { requireProject } from '@/features/projects/access';
import { ProjectNav } from '@/features/projects/project-nav';

export default async function ProjectAnalyticsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { project, supabase } = await requireProject(id, true);
  const { data, error } = await supabase.rpc('project_buyer_analytics', { target_project: id });

  return (
    <>
      <Link href={`/dashboard/projects/${id}`} className={styles.backLink}>
        ← Project overview
      </Link>
      <div className={styles.pageHeading}>
        <h1>Buyer map analytics</h1>
        <p>{project.name} · Last 30 days</p>
      </div>
      <ProjectNav id={id} active="analytics" showAnalytics />
      {error || !data ? (
        <p className={styles.error}>Buyer map analytics is unavailable right now.</p>
      ) : (
        <BuyerAnalyticsPanel buyer={data} />
      )}
    </>
  );
}
