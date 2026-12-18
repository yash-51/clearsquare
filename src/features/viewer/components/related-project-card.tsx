'use client';

import { useState } from 'react';
import { ChevronRight, ImageIcon } from 'lucide-react';
import type { RelatedBuyerProject } from '../related-project';
import styles from '../project-menu.module.css';

export function RelatedProjectCard({ project }: { project: RelatedBuyerProject }) {
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const photo = project.photoId && failedPhoto !== project.photoId
    ? `/p/${project.publicId}/assets/${project.photoId}`
    : null;

  return (
    <section className={styles.relatedProject}>
      <h3>{project.developerName.trim() ? `More from ${project.developerName}` : 'More from the developer'}</h3>
      <a className={styles.relatedCard} href={`/p/${project.publicId}`}>
        <span className={styles.relatedPhoto}>
          {photo
            ? <img src={photo} alt="" loading="lazy" onError={() => setFailedPhoto(project.photoId)} />
            : <ImageIcon size={20} aria-hidden="true" />}
        </span>
        <span className={styles.relatedCopy}>
          <strong>{project.name}</strong>
          {project.location && <small>{project.location}</small>}
        </span>
        <ChevronRight size={17} aria-hidden="true" />
      </a>
    </section>
  );
}
