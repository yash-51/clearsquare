import Link from 'next/link';
import { readProject } from '@/features/projects/read-project';
import { ProjectNav } from '@/features/projects/project-nav';
import {
  UploadForm,
  FileDownload,
  FileDetailsForm,
  PhotoOrderControls,
} from '@/features/files/components';
import styles from '@/features/dashboard/workspace.module.css';
export default async function FilesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, canManage, supabase, result } = await readProject(id, (supabase) =>
    supabase.from('project_files').select('*').eq('project_id', id).order('sort_order').order('id'),
  );
  if (result.error) throw new Error('Project files could not be loaded.');
  const files = result.data;
  const active = files.filter((file) => !file.archived_at);
  const photos = active.filter((file) => file.kind === 'photo' && file.upload_status === 'ready');
  const images = Object.fromEntries(
    await Promise.all(
      active
        .filter((file) => file.upload_status === 'ready' && file.mime_type.startsWith('image/'))
        .map(async (file) => {
          const { data } = await supabase.storage
            .from('project-files')
            .createSignedUrl(`${file.organisation_id}/${file.project_id}/${file.id}`, 900);
          return [file.id, data?.signedUrl] as const;
        }),
    ),
  );
  const sections = [
    { title: 'Project photos', files: active.filter((file) => file.kind === 'photo') },
    { title: 'Brochure & documents', files: active.filter((file) => file.kind === 'document') },
    { title: 'Layout sources', files: active.filter((file) => file.kind === 'source') },
    { title: 'Archived files', files: files.filter((file) => file.archived_at) },
  ];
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
      {sections.map((section) => (
        <section className={styles.resourceSection} key={section.title}>
          <h2>{section.title}</h2>
          {section.title === 'Project photos' && canManage && photos.length > 0 && (
            <p className={styles.help}>
              The first photo selected for buyers is the gallery cover. Republish after changing the
              order.
            </p>
          )}
          {!section.files.length ? (
            <p>No files added yet.</p>
          ) : (
            <div className={styles.projectGrid}>
              {section.files.map((file) => (
                <article className={styles.panel} key={file.id}>
                  {images[file.id] && (
                    <img
                      alt={file.caption || file.original_name}
                      src={images[file.id]}
                      loading="lazy"
                      decoding="async"
                      style={{
                        width: '100%',
                        aspectRatio: '4 / 3',
                        objectFit: file.kind === 'document' ? 'contain' : 'cover',
                        borderRadius: 10,
                      }}
                    />
                  )}
                  <h3 style={{ overflowWrap: 'anywhere' }}>{file.original_name}</h3>
                  {photos.includes(file) && (
                    <p className={styles.help}>
                      Gallery position {photos.indexOf(file) + 1} ·{' '}
                      {file.publish_requested ? 'Selected for buyers' : 'Draft only'}
                    </p>
                  )}
                  {canManage && photos.includes(file) && (
                    <PhotoOrderControls
                      file={file}
                      first={photos[0] === file}
                      last={photos.at(-1) === file}
                    />
                  )}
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
      ))}
    </>
  );
}
