import Link from 'next/link';
import { readProject } from '@/features/projects/read-project';
import { ProjectNav } from '@/features/projects/project-nav';
import { UploadForm, FileDownload, FileDetailsForm } from '@/features/files/components';
import styles from '@/features/dashboard/workspace.module.css';
export default async function FilesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, canManage, result } = await readProject(id, (supabase) =>
    supabase
      .from('project_files')
      .select('*')
      .eq('project_id', id)
      .order('sort_order')
      .order('created_at', { ascending: false }),
  );
  if (result.error) throw new Error('Project files could not be loaded.');
  return (
    <>
      <Link href="/dashboard/projects" className={styles.backLink}>
        ← All projects
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.badge}>Private draft</span>
        <h1>{project.name}</h1>
        <p>Keep project plans, photos and documents together.</p>
      </div>
      <ProjectNav id={id} active="files" showAnalytics={canManage} />
      {canManage && (
        <section className={styles.panel}>
          <h2>Upload a file</h2>
          <UploadForm projectId={id} />
        </section>
      )}
      <section className={styles.resourceSection}>
        <h2>Project files</h2>
        {!result.data.length ? (
          <p>No files added yet.</p>
        ) : (
          <div className={styles.projectGrid}>
            {result.data.map((file) => (
              <article className={styles.panel} key={file.id}>
                <h2>{file.original_name}</h2>
                <p>
                  {file.kind === 'source'
                    ? 'Layout source'
                    : file.kind === 'photo'
                      ? 'Project photo'
                      : 'Document'}{' '}
                  · {(file.size_bytes / 1024 / 1024).toFixed(2)} MB
                </p>
                <p className={styles.help}>
                  {file.archived_at
                    ? 'Archived'
                    : file.upload_status === 'ready'
                      ? file.kind === 'source'
                        ? 'Awaiting layout preparation'
                        : 'Uploaded · private'
                      : 'Upload incomplete — archive and upload again'}
                </p>
                {!file.archived_at && file.upload_status === 'ready' && (
                  <FileDownload id={file.id} />
                )}
                {canManage ? (
                  <details className={styles.resourceEditor}>
                    <summary>{file.archived_at ? 'Restore file' : 'Manage file'}</summary>
                    <FileDetailsForm file={file} />
                  </details>
                ) : (
                  file.caption && <p>{file.caption}</p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
