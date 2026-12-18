'use client';
import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, FileText, MapPin } from 'lucide-react';
import type { ViewerAsset, ViewerData } from '../model';
import { getPreviewAsset } from '../actions';
import styles from '../viewer.module.css';
import menuStyles from '../project-menu.module.css';
import { ProjectMenu, type ProjectSection } from './project-menu';
import { NearbyPlaces } from './nearby-places';
import type { Bounds } from '@/features/maps/preview-model';
import { AmenityList } from './amenity-list';
import { BrochurePhoto, ProjectPhotos } from './project-photos';
export function ProjectInformation({
  data,
  nearbyMapBounds,
  onShowNearby,
  initialSection = 'menu',
}: {
  data: ViewerData;
  nearbyMapBounds?: Bounds;
  onShowNearby?: (id: string | null) => void;
  initialSection?: ProjectSection;
}) {
  const { project } = data;
  const [section, setInfoTab] = useState<ProjectSection>(initialSection);
  const infoTab = section === 'about' && data.buyerVisibility?.about === false ? 'menu' : section;
  return (
    <>
      {infoTab === 'menu' ? (
        <ProjectMenu data={data} onSection={setInfoTab} />
      ) : (
        <button className={menuStyles.back} onClick={() => setInfoTab('menu')}>
          <ArrowLeft size={16} />
          Back to project
        </button>
      )}
      {infoTab === 'about' && (
        <div className={styles.about}>
          {project.description ? (
            <p>{project.description}</p>
          ) : (
            <p className={styles.empty}>The developer has not added a project description yet.</p>
          )}
          {project.location_label && (
            <p className={styles.location}>
              <MapPin size={17} />
              {project.location_label}
            </p>
          )}
        </div>
      )}
      {infoTab === 'highlights' && (
        <section className={styles.about}>
          <h3>Project highlights</h3>
          <ul className={styles.highlights}>
            {project.highlights.map((highlight, index) => (
              <li key={index}>
                <Check size={15} aria-hidden="true" />
                {highlight}
              </li>
            ))}
          </ul>
        </section>
      )}
      {infoTab === 'amenities' && <AmenityList amenities={data.amenities} />}
      {infoTab === 'nearby' && (
        <NearbyPlaces places={data.nearby} mapBounds={nearbyMapBounds} onShowMap={onShowNearby} />
      )}
      <ProjectPhotos data={data} visible={infoTab === 'photos'} />
      {infoTab === 'documents' && (
        <div className={styles.assets}>
          {data.assets
            .filter((f) => f.kind === 'document')
            .map((asset) =>
              asset.mime_type.startsWith('image/') ? (
                <BrochurePhoto
                  key={asset.id}
                  photo={asset}
                  projectId={project.id}
                  publicId={data.publication?.publicId}
                />
              ) : (
                <AssetCard
                  key={asset.id}
                  asset={asset}
                  projectId={project.id}
                  publicId={data.publication?.publicId}
                />
              ),
            )}
          {!data.assets.some((f) => f.kind === 'document') && (
            <p className={styles.empty}>No {infoTab} selected for buyer display yet.</p>
          )}
        </div>
      )}
    </>
  );
}

function AssetCard({
  asset,
  projectId,
  publicId,
}: {
  asset: ViewerAsset;
  projectId: string;
  publicId?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function open() {
    setPending(true);
    setError('');
    try {
      const result = publicId
        ? { url: `/p/${publicId}/assets/${asset.id}` }
        : await getPreviewAsset(projectId, asset.id);
      if ('error' in result) {
        setError(result.error);
        return;
      }
      window.location.assign(result.url);
    } catch {
      setError('Could not open the file. Please try again.');
    } finally {
      setPending(false);
    }
  }
  return (
    <article className={styles.assetCard}>
      <div className={styles.assetIcon}>
        <FileText size={25} />
      </div>
      <div>
        <strong>{asset.caption || asset.original_name}</strong>
        <button className={styles.secondary} disabled={pending} onClick={open}>
          {pending ? 'Opening…' : 'Download PDF'}
          <ArrowUpRight size={15} />
        </button>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
    </article>
  );
}
