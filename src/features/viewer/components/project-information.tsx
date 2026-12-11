'use client';
import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, FileText, ImageIcon, MapPin } from 'lucide-react';
import type { ViewerAsset, ViewerData } from '../model';
import { getPreviewAsset } from '../actions';
import styles from '../viewer.module.css';
import menuStyles from '../project-menu.module.css';
import { ProjectMenu, type ProjectSection } from './project-menu';
import { NearbyPlaces } from './nearby-places';
import type { Bounds } from '@/features/maps/preview-model';
import { AmenityList } from './amenity-list';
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
  const [infoTab, setInfoTab] = useState<ProjectSection>(initialSection);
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
          {project.highlights.length > 0 && (
            <section>
              <h3>Project highlights</h3>
              <ul className={styles.highlights}>
                {project.highlights.map((h, i) => (
                  <li key={i}>
                    <Check size={15} />
                    {h}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      {infoTab === 'amenities' && <AmenityList amenities={data.amenities} />}
      {infoTab === 'nearby' && (
        <NearbyPlaces places={data.nearby} mapBounds={nearbyMapBounds} onShowMap={onShowNearby} />
      )}
      {(infoTab === 'photos' || infoTab === 'documents') && (
        <div className={styles.assets}>
          {data.assets
            .filter((f) => f.kind === (infoTab === 'photos' ? 'photo' : 'document'))
            .map((asset) => (
              <AssetCard
                key={asset.id}
                asset={asset}
                projectId={project.id}
                publicId={data.publication?.publicId}
              />
            ))}
          {!data.assets.some((f) => f.kind === (infoTab === 'photos' ? 'photo' : 'document')) && (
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
  const [url, setUrl] = useState<string | null>(null);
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
      if (asset.kind === 'photo') setUrl(result.url);
      else window.location.assign(result.url);
    } catch {
      setError('Could not open the file. Please try again.');
    } finally {
      setPending(false);
    }
  }
  return (
    <article className={styles.assetCard}>
      {url && asset.kind === 'photo' ? (
        <img
          src={url}
          alt={asset.caption || asset.original_name}
          loading="lazy"
          onError={() => {
            setUrl(null);
            setError('Photo expired or unavailable. Load it again.');
          }}
        />
      ) : (
        <div className={styles.assetIcon}>
          {asset.kind === 'photo' ? <ImageIcon size={25} /> : <FileText size={25} />}
        </div>
      )}
      <div>
        <strong>{asset.caption || asset.original_name}</strong>
        <button className={styles.secondary} disabled={pending} onClick={open}>
          {pending ? 'Opening…' : asset.kind === 'photo' ? 'Load photo' : 'Download PDF'}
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
