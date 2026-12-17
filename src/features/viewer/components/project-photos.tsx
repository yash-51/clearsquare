import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImageIcon } from 'lucide-react';
import { getPreviewAsset } from '../actions';
import type { ViewerAsset, ViewerData } from '../model';
import styles from './project-photos.module.css';

export function ProjectPhotos({ data, visible }: { data: ViewerData; visible: boolean }) {
  const photos = data.assets.filter((asset) => asset.kind === 'photo');
  const [selected, setSelected] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const index = Math.min(selected, photos.length - 1);

  function step(direction: number) {
    setSelected((current) => Math.max(0, Math.min(photos.length - 1, current + direction)));
  }

  if (!photos.length) return visible ? <p>No project photos yet.</p> : null;

  return (
    <section
      hidden={!visible}
      aria-label="Project photos"
      className={styles.gallery}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        step(event.key === 'ArrowLeft' ? -1 : 1);
      }}
    >
      <div
        className={styles.stage}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          start.current =
            event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchCancel={() => {
          start.current = null;
        }}
        onTouchEnd={(event) => {
          const origin = start.current;
          start.current = null;
          if (!origin || event.touches.length) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - origin.x;
          const dy = touch.clientY - origin.y;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
        }}
      >
        {photos.map((photo, position) => {
          if (position > 1 && (!visible || Math.abs(position - index) > 1)) return null;
          return (
            <div key={photo.id} className={styles.slide} hidden={position !== index}>
              <ProjectPhoto
                photo={photo}
                position={position}
                projectId={data.project.id}
                publicId={data.publication?.publicId}
              />
            </div>
          );
        })}
      </div>
      <div className={styles.toolbar}>
        {photos.length > 1 && (
          <button
            type="button"
            aria-label="Previous photo"
            aria-disabled={index === 0}
            onClick={() => step(-1)}
          >
            <ChevronLeft size={21} aria-hidden="true" />
          </button>
        )}
        <p aria-live="polite" aria-atomic="true">
          <span>
            Photo {index + 1} of {photos.length}
          </span>
          {photos[index].caption && <strong>{photos[index].caption}</strong>}
        </p>
        {photos.length > 1 && (
          <button
            type="button"
            aria-label="Next photo"
            aria-disabled={index === photos.length - 1}
            onClick={() => step(1)}
          >
            <ChevronRight size={21} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}

export function BrochurePhoto({
  photo,
  projectId,
  publicId,
}: {
  photo: ViewerAsset;
  projectId: string;
  publicId?: string;
}) {
  return (
    <figure className={`${styles.gallery} ${styles.brochure}`}>
      <div className={styles.stage}>
        <div className={styles.slide}>
          <ProjectPhoto photo={photo} position={0} projectId={projectId} publicId={publicId} />
        </div>
      </div>
      {photo.caption && <figcaption>{photo.caption}</figcaption>}
    </figure>
  );
}

export function ProjectPhoto({
  photo,
  position,
  projectId,
  publicId,
  thumbnail = false,
}: {
  photo: ViewerAsset;
  position: number;
  projectId: string;
  publicId?: string;
  thumbnail?: boolean;
}) {
  const [attempt, setAttempt] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const url = publicId
    ? `/p/${publicId}/assets/${photo.id}${attempt ? `?retry=${attempt}` : ''}`
    : previewUrl;

  useEffect(() => {
    if (publicId) return;
    let active = true;
    getPreviewAsset(projectId, photo.id)
      .then((result) => {
        if (!active) return;
        if ('url' in result) setPreviewUrl(result.url);
        else setStatus('error');
      })
      .catch(() => {
        if (active) setStatus('error');
      });
    return () => {
      active = false;
    };
  }, [projectId, photo.id, publicId, attempt]);

  return (
    <>
      {url && status !== 'error' && (
        <img
          src={url}
          alt={
            thumbnail
              ? ''
              : photo.caption ||
                (photo.kind === 'document' ? 'Brochure image' : `Project photo ${position + 1}`)
          }
          loading="eager"
          decoding="async"
          draggable={false}
          data-ready={status === 'ready'}
          onLoad={() => setStatus('ready')}
          onError={() => setStatus('error')}
        />
      )}
      {!thumbnail && status !== 'ready' && (
        <div className={styles.placeholder}>
          <ImageIcon size={25} aria-hidden="true" />
          {status === 'error' ? (
            <>
              <p role="status">Photo unavailable</p>
              <button
                type="button"
                onClick={() => {
                  setPreviewUrl(undefined);
                  setStatus('loading');
                  setAttempt((current) => current + 1);
                }}
              >
                Try again
              </button>
            </>
          ) : (
            <p role="status">Loading photo…</p>
          )}
        </div>
      )}
    </>
  );
}
