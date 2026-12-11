import Link from 'next/link';
import { getAvailabilityWorkspace } from '@/features/inventory/availability-queries';
import { ProjectNav } from '@/features/projects/project-nav';
import { InventoryManager } from '@/features/inventory/inventory-manager';
import styles from '@/features/dashboard/workspace.module.css';

export default async function InventoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const {
    project,
    canManage,
    result: { revision, plots, inventory, events },
  } = await getAvailabilityWorkspace(id);
  return (
    <>
      <Link href={`/dashboard/projects/${id}`} className={styles.backLink}>
        ← Project overview
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.badge}>Private workspace</span>
        <h1>Plot availability</h1>
        <p>
          {project.name} ·{' '}
          {revision ? `Revision ${revision.revision_number}` : 'Layout review pending'}
        </p>
      </div>
      <ProjectNav id={id} active="inventory" showAnalytics={canManage} />
      {revision ? (
        <>
          <div className={styles.inlineAction}>
            <Link
              className={styles.secondaryButton}
              target="_blank"
              rel="noopener noreferrer"
              href={`/preview/projects/${id}/${revision.id}`}
            >
              Open preview with saved availability ↗
            </Link>
            <p className={styles.help}>The open preview checks for updates every 30 seconds.</p>
          </div>
          <p className={styles.help}>
            Saved availability also updates the published buyer page. Changes are recorded in
            history; unset plots show No info.
          </p>
          <InventoryManager
            key={project.id}
            projectId={project.id}
            plots={plots}
            inventory={inventory}
            events={events}
          />
        </>
      ) : (
        <section className={styles.panel}>
          <h2>Layout preparation comes first</h2>
          <p>
            {canManage
              ? 'Prepare and validate a layout before editing inventory.'
              : 'Your developer must review a prepared layout before sales can update inventory.'}
          </p>
          <Link href={`/dashboard/projects/${id}/layout`}>View layouts →</Link>
        </section>
      )}
    </>
  );
}
