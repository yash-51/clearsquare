import Link from 'next/link';
import { NotificationQueue } from '@/features/notifications/settings-form';
import { notificationConfiguration } from '@/features/notifications/dispatcher';
import { getProjectEnquiries } from '@/features/enquiries/queries';
import { EnquiryDashboard } from '@/features/enquiries/enquiry-dashboard';
import { ProjectNav } from '@/features/projects/project-nav';
import styles from '@/features/dashboard/workspace.module.css';
import leadsStyles from '@/features/enquiries/lead-dashboard.module.css';
export default async function EnquiriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { id } = await params;
  const requested = Number((await searchParams).page ?? 1);
  const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, 10000) : 1;
  const {
    project,
    leads,
    total,
    labels,
    canManage,
    notificationCounts: counts,
  } = await getProjectEnquiries(id, page);
  return (
    <>
      <Link href={`/dashboard/projects/${id}`} className={styles.backLink}>
        ← Project overview
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.badge}>Private workspace</span>
        <h1>Enquiries</h1>
        <p>
          {project.name} · {total} enquiries
        </p>
      </div>
      <ProjectNav id={id} active="enquiries" showAnalytics={canManage} />
      <EnquiryDashboard
        leads={leads}
        labels={labels}
        projectName={project.name}
        total={total}
        page={page}
      />
      <nav className={leadsStyles.pagination} aria-label="Enquiry pages">
        {page > 1 && <Link href={`?page=${page - 1}`}>← Previous</Link>}
        <span>Page {page}</span>
        {page * 30 < total && <Link href={`?page=${page + 1}`}>Next →</Link>}
      </nav>
      {(canManage || !project.whatsapp_phone) && (
        <details className={leadsStyles.setup}>
          <summary>Team setup &amp; delivery settings</summary>
          <div className={leadsStyles.setupBody}>
            {!project.whatsapp_phone && (
              <div>
                <strong>Buyer WhatsApp handoff is not configured</strong>
                <p>
                  Enquiries are still saved here.{' '}
                  {canManage ? (
                    <Link href={`/dashboard/projects/${id}/edit`}>
                      Add a team name and WhatsApp number in Buyer contact →
                    </Link>
                  ) : (
                    'Ask your developer to add a WhatsApp number in project settings.'
                  )}
                </p>
              </div>
            )}
            {canManage && (
              <NotificationQueue
                projectId={id}
                counts={counts}
                configured={Boolean(notificationConfiguration())}
              />
            )}
          </div>
        </details>
      )}
    </>
  );
}
