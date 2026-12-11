import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAccess } from '@/features/auth/session';
import { mapPreviewBudget } from '@/features/maps/budget';
import { getMapHealth } from '@/features/maps/map-health';
import { mapIssueLabels } from '@/features/maps/map-health-model';
import { MapHealthAlert } from '@/features/maps/components/map-health-alert';
import { DashboardRefresh } from '@/features/dashboard/components/dashboard-refresh';
import { UsageSummary } from '@/features/operations/usage-summary';
import styles from '@/features/maps/components/map-health.module.css';
import workspace from '@/features/dashboard/workspace.module.css';

const formatTime = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});
const stageLabel = {
  session: 'Opening the map',
  credits: 'Loading attribution',
  tiles: 'Loading imagery',
};

export default async function MapHealthPage() {
  const context = await requireAccess();
  if (!context.isPlatformAdmin) notFound();
  const [report, budget, infrastructure] = await Promise.all([
    getMapHealth(context.supabase),
    mapPreviewBudget(context.supabase, 'status').catch(() => null),
    context.supabase.rpc('infrastructure_health', {}),
  ]);
  return (
    <>
      <div className={`${workspace.pageHeading} ${styles.header}`}>
        <div>
          <h1>Map health</h1>
          <p>Satellite activity for published buyer maps. Times are shown in IST.</p>
        </div>
        <DashboardRefresh />
      </div>
      {report && <MapHealthAlert affected={report.affected} link={false} />}
      <UsageSummary budget={budget} infrastructure={infrastructure.data} />
      {!report ? (
        <p className={workspace.notice}>
          Map logs are unavailable. Check the map health database migration.
        </p>
      ) : (
        <>
          <section className={`${workspace.panel} ${styles.section}`}>
            <h2>Project status</h2>
            <p>Activity recorded over the last 24 hours.</p>
            {report.projects.length ? (
              <div className={styles.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Project</th>
                      <th scope="col">Status</th>
                      <th scope="col">Last successful open</th>
                      <th scope="col">Last issue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.projects.map((project) => (
                      <tr key={project.id}>
                        <td>
                          <Link href={`/dashboard/projects/${project.id}`}>{project.name}</Link>
                          <small>{project.workspace}</small>
                        </td>
                        <td className={project.last_issue ? styles.issue : undefined}>
                          {project.last_issue
                            ? 'Issue recorded'
                            : project.last_ready
                              ? 'No issues reported'
                              : 'No activity recorded'}
                        </td>
                        <td className={styles.time}>
                          {project.last_ready
                            ? formatTime.format(new Date(project.last_ready))
                            : '—'}
                        </td>
                        <td>
                          {project.last_issue && project.last_reason ? (
                            <>
                              {mapIssueLabels[project.last_reason]}
                              <small>{formatTime.format(new Date(project.last_issue))}</small>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No published projects with satellite imagery.</p>
            )}
          </section>
          <section className={`${workspace.panel} ${styles.section}`}>
            <h2>Issue log</h2>
            <p>
              Latest 60 issues from the last 24 hours. Repeated issues of the same type are grouped
              by minute.
            </p>
            {report.events.length ? (
              <div className={styles.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Time</th>
                      <th scope="col">Project</th>
                      <th scope="col">Action</th>
                      <th scope="col">Issue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.events.map((event) => (
                      <tr
                        key={`${event.project_id}/${event.observed_at}/${event.stage}/${event.outcome}`}
                      >
                        <td className={styles.time}>
                          {formatTime.format(new Date(event.observed_at))}
                        </td>
                        <td>
                          <Link href={`/dashboard/projects/${event.project_id}`}>{event.name}</Link>
                        </td>
                        <td>{stageLabel[event.stage]}</td>
                        <td>{mapIssueLabels[event.outcome]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No satellite issues recorded in the last 24 hours.</p>
            )}
          </section>
        </>
      )}
    </>
  );
}
