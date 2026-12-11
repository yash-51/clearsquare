import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAccess } from '@/features/auth/session';
import { DashboardRefresh } from '@/features/dashboard/components/dashboard-refresh';
import { notificationConfiguration } from '@/features/notifications/dispatcher';
import { buyerShareUrl } from '@/features/publishing/buyer-share-url';
import { BuyerCheckButton } from '@/features/operations/buyer-check-button';
import { buyerMonitorEnabled } from '@/features/operations/buyer-monitor';
import { hostingLogs } from '@/features/operations/hosting-logs';
import type { CheckResult } from '@/features/operations/buyer-check';
import styles from '@/features/maps/components/map-health.module.css';
import workspace from '@/features/dashboard/workspace.module.css';

const timeFormat = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});
const operationLabel = {
  buyer_link: 'Buyer link',
  availability: 'Availability refresh',
  enquiry_save: 'Enquiry save',
};
const time = (value: string) => timeFormat.format(new Date(value));
const failed = (issue: string | null, success: string | null) =>
  Boolean(issue && (!success || Date.parse(issue) >= Date.parse(success)));
const checkLabel: Record<CheckResult, string> = {
  ok: 'Passed',
  protected: 'Sign-in required',
  missing: 'Page not found',
  unexpected: 'Unexpected response',
  unavailable: 'Unavailable',
  skipped: 'Pending buyer-link check',
};
const duration = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`);

function PublicCheck({
  result,
  at,
  responseMs,
  streak,
  stale,
}: {
  result: CheckResult | undefined;
  at: string | null | undefined;
  responseMs: number | null | undefined;
  streak: number;
  stale: boolean;
}) {
  if (!result) return <small>QR check pending</small>;
  return (
    <>
      <small className={streak >= 2 ? styles.issue : undefined}>
        QR check · {checkLabel[result]}
        {responseMs != null && ` · ${duration(responseMs)}`}
      </small>
      {at && (
        <small>
          {time(at)}
          {stale && ' · check overdue'}
          {streak >= 2 && ` · ${streak} failed checks`}
        </small>
      )}
    </>
  );
}

function ObservedHealth({
  published,
  okAt,
  issueAt,
}: {
  published: boolean;
  okAt: string | null;
  issueAt: string | null;
}) {
  if (!published) return <>Unpublished</>;
  if (issueAt && failed(issueAt, okAt))
    return (
      <>
        <span className={styles.issue}>Last request failed</span>
        <small>{time(issueAt)}</small>
      </>
    );
  if (okAt)
    return (
      <>
        Last request passed<small>{time(okAt)}</small>
      </>
    );
  return <>No recent requests</>;
}

export default async function OperationsPage() {
  const context = await requireAccess();
  if (!context.isPlatformAdmin) notFound();
  const [{ data, error }, checksResult] = await Promise.all([
    context.supabase.rpc('operations_report', {}),
    context.supabase.rpc('buyer_checks_report', {}),
  ]);
  const report = error ? null : data;
  const checks = checksResult.data ?? {};
  const logs = hostingLogs();
  const monitorEnabled = buyerMonitorEnabled();
  const emailReady = Boolean(
    notificationConfiguration() && process.env.SUPABASE_NOTIFICATION_SERVER_KEY?.trim(),
  );
  const lastHour = report ? Date.parse(report.checked_at) - 60 * 60 * 1000 : 0;
  const overdue = report ? Date.parse(report.checked_at) - 45 * 60 * 1000 : 0;
  const attention = (report?.projects ?? []).flatMap((project) => {
    const reasons = [];
    const check = checks[project.id];
    if (project.published && check?.link_streak >= 2)
      reasons.push('Buyer link failed consecutive QR checks');
    if (project.published && check?.inventory_streak >= 2)
      reasons.push('Inventory failed consecutive QR checks');
    if (project.published && monitorEnabled && check && Date.parse(check.checked_at) < overdue)
      reasons.push('QR check overdue');
    if (
      project.published &&
      project.availability_failure_minutes >= 2 &&
      failed(project.availability_issue_at, project.availability_ok_at)
    )
      reasons.push('Availability refresh failed repeatedly in the past 15 minutes');
    if (project.enquiry_issue_at && Date.parse(project.enquiry_issue_at) >= lastHour)
      reasons.push('Enquiry save failed in the past hour');
    if (project.needs_review)
      reasons.push(
        `${project.needs_review} email ${project.needs_review === 1 ? 'needs' : 'need'} review`,
      );
    if (emailReady && project.has_notification_recipient && project.delayed)
      reasons.push(
        `${project.delayed} ${project.delayed === 1 ? 'email' : 'emails'} waiting 10 minutes or longer`,
      );
    return reasons.length ? [{ id: project.id, name: project.name, reasons }] : [];
  });

  return (
    <>
      <div className={`${workspace.pageHeading} ${styles.header}`}>
        <div>
          <h1>Operations</h1>
          <p>Buyer links, availability, and enquiry delivery across workspaces.</p>
        </div>
        <DashboardRefresh />
      </div>
      {!report ? (
        <p className={workspace.notice}>
          Operations data is unavailable. Check the operations database migration.
        </p>
      ) : (
        <>
          {attention.length > 0 && (
            <section className={styles.alert} aria-label="Needs attention" role="status">
              <strong>Needs attention</strong>
              {attention.map((project) => (
                <span key={project.id}>
                  <Link href={`#project-${project.id}`}>{project.name}</Link> ·{' '}
                  {project.reasons.join(' · ')}
                </span>
              ))}
            </section>
          )}
          {!emailReady && (
            <p className={workspace.notice}>
              Automatic enquiry email setup is pending. Enquiries are still saved.
            </p>
          )}
          {(!monitorEnabled || checksResult.error) && (
            <p className={workspace.notice}>
              {checksResult.error
                ? 'QR check data is unavailable. Check the buyer checks database migration.'
                : 'Automatic QR checks need the server health credential and scheduled worker.'}
            </p>
          )}
          <section className={workspace.panel}>
            <h2>Project health</h2>
            <p>
              QR checks open the published buyer link without signing in. Request timings are
              sampled over 24 hours. Buyer responses of 2 seconds or more are flagged as slow. Times
              are shown in IST.
            </p>
            {monitorEnabled && !checksResult.error && <BuyerCheckButton />}
            {report.projects.length ? (
              <div className={styles.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Project</th>
                      <th scope="col">Buyer link</th>
                      <th scope="col">Availability</th>
                      <th scope="col">Enquiry saves</th>
                      <th scope="col">Notification email</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.projects.map((project) => {
                      const link = project.published ? buyerShareUrl(project.public_id) : null;
                      const check = checks[project.id];
                      return (
                        <tr key={project.id} id={`project-${project.id}`}>
                          <td>
                            <Link href={`/dashboard/projects/${project.id}`}>{project.name}</Link>
                            <small>{project.workspace}</small>
                          </td>
                          <td>
                            <ObservedHealth
                              published={project.published}
                              okAt={project.buyer_ok_at}
                              issueAt={project.buyer_issue_at}
                            />
                            {project.published && (
                              <PublicCheck
                                result={check?.link_result}
                                at={check?.checked_at}
                                responseMs={check?.link_ms}
                                streak={check?.link_streak ?? 0}
                                stale={!!check && Date.parse(check.checked_at) < overdue}
                              />
                            )}
                            {project.buyer_response_ms != null && (
                              <small>
                                Latest sampled server response ·{' '}
                                {duration(project.buyer_response_ms)}
                              </small>
                            )}
                            {project.buyer_slow_minutes > 0 && (
                              <small className={styles.issue}>
                                Slow responses recorded in {project.buyer_slow_minutes} min
                              </small>
                            )}
                            {link && (
                              <small>
                                <a href={link} target="_blank" rel="noopener noreferrer">
                                  Open buyer link
                                </a>
                              </small>
                            )}
                          </td>
                          <td>
                            <ObservedHealth
                              published={project.published}
                              okAt={project.availability_ok_at}
                              issueAt={project.availability_issue_at}
                            />
                            {project.published && (
                              <PublicCheck
                                result={check?.inventory_result}
                                at={check?.inventory_checked_at}
                                responseMs={check?.inventory_ms}
                                streak={check?.inventory_streak ?? 0}
                                stale={Boolean(
                                  check?.inventory_checked_at &&
                                  Date.parse(check.inventory_checked_at) < overdue,
                                )}
                              />
                            )}
                            {project.availability_response_ms != null && (
                              <small>
                                Latest sampled server response ·{' '}
                                {duration(project.availability_response_ms)}
                              </small>
                            )}
                            {project.availability_failure_minutes > 0 && (
                              <small>
                                Refresh failures recorded in {project.availability_failure_minutes}{' '}
                                min in the past 15 min
                              </small>
                            )}
                          </td>
                          <td>
                            <Link href={`/dashboard/projects/${project.id}/enquiries`}>
                              {project.saved_recently} saved in 24 hours
                            </Link>
                            {project.last_saved_at && (
                              <small>Last save {time(project.last_saved_at)}</small>
                            )}
                            {project.enquiry_issue_at && (
                              <small
                                className={
                                  Date.parse(project.enquiry_issue_at) >= lastHour
                                    ? styles.issue
                                    : undefined
                                }
                              >
                                Last failure {time(project.enquiry_issue_at)}
                              </small>
                            )}
                          </td>
                          <td>
                            {!emailReady || !project.has_notification_recipient
                              ? 'Setup pending'
                              : `${project.pending} pending`}
                            {(!emailReady || !project.has_notification_recipient) &&
                              project.pending > 0 && <small>{project.pending} waiting</small>}
                            {project.oldest_pending_at && (
                              <small>Oldest pending {time(project.oldest_pending_at)}</small>
                            )}
                            {project.needs_review > 0 && (
                              <small className={styles.issue}>
                                {project.needs_review} need review
                              </small>
                            )}
                            {project.last_accepted_at && (
                              <small>Provider accepted {time(project.last_accepted_at)}</small>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No projects yet.</p>
            )}
          </section>
          <section className={`${workspace.panel} ${styles.section}`}>
            <h2>Issue log</h2>
            <p>Latest 60 issues from the last 24 hours. Repeated issues are grouped by minute.</p>
            <p>
              For platform-wide errors and response times, open{' '}
              <a href={logs.url} target="_blank" rel="noreferrer">
                {logs.label}
              </a>
              .
            </p>
            {report.issues.length ? (
              <div className={styles.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Time</th>
                      <th scope="col">Project</th>
                      <th scope="col">Operation</th>
                      <th scope="col">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.issues.map((issue) => (
                      <tr
                        key={`${issue.project_id}/${issue.observed_at}/${issue.operation}/${issue.outcome}`}
                      >
                        <td className={styles.time}>{time(issue.observed_at)}</td>
                        <td>
                          <Link href={`/dashboard/projects/${issue.project_id}`}>{issue.name}</Link>
                        </td>
                        <td>{operationLabel[issue.operation]}</td>
                        <td>
                          {issue.outcome === 'rate_limited'
                            ? 'Enquiry limit reached'
                            : issue.outcome === 'slow'
                              ? 'Slow response'
                              : 'Failed'}
                          {issue.response_ms != null && ` · ${duration(issue.response_ms)}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No issues recorded in the last 24 hours.</p>
            )}
          </section>
        </>
      )}
    </>
  );
}
