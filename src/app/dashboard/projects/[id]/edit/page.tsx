import Link from 'next/link';
import { NotificationSettings } from '@/features/notifications/settings-form';
import { notificationConfiguration } from '@/features/notifications/dispatcher';
import { requireProject } from '@/features/projects/access';
import { requireWorkspace } from '@/features/auth/session';
import { ProjectNav } from '@/features/projects/project-nav';
import { ProjectForm } from '@/features/projects/project-form';
import styles from '@/features/dashboard/workspace.module.css';
export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [context, workspace] = await Promise.all([requireProject(id, true), requireWorkspace()]);
  const { project } = context;
  const settings = await context.supabase
    .from('project_enquiry_settings')
    .select('notification_email')
    .eq('project_id', id)
    .maybeSingle();
  return (
    <>
      <Link className={styles.backLink} href={`/dashboard/projects/${id}`}>
        ← Project overview
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.eyebrow}>PRIVATE DRAFT</span>
        <h1>Edit project</h1>
        <p>{project.name}</p>
      </div>
      <ProjectNav id={id} active="settings" showAnalytics />
      <NotificationSettings
        projectId={id}
        email={settings.data?.notification_email ?? ''}
        configured={Boolean(notificationConfiguration())}
      />
      <ProjectForm project={project} organisations={workspace.organisations} />
    </>
  );
}
