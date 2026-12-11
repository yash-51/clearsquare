import {
  ArrowUpRight,
  ChevronRight,
  FileText,
  Images,
  Info,
  MapPin,
  Navigation,
  Trees,
} from 'lucide-react';
import type { ViewerData } from '../model';
import styles from '../project-menu.module.css';
import { getSiteContext } from '../site-context';

export type ProjectSection = 'menu' | 'about' | 'photos' | 'documents' | 'nearby' | 'amenities';

export function ProjectMenu({
  data,
  onSection,
}: {
  data: ViewerData;
  onSection: (section: ProjectSection) => void;
}) {
  const photos = data.assets.filter((file) => file.kind === 'photo').length;
  const documents = data.assets.filter((file) => file.kind === 'document').length;
  const context = getSiteContext(data);
  return (
    <div className={styles.menu}>
      <button className={styles.gallery} onClick={() => onSection('photos')}>
        <Images size={32} strokeWidth={1.3} />
        <span>
          <strong>Project gallery</strong>
          <small>
            {photos ? `${photos} ${photos === 1 ? 'photo' : 'photos'}` : 'Photos will appear here'}
          </small>
        </span>
        <ArrowUpRight size={20} />
      </button>
      <div className={styles.rows}>
        <button onClick={() => onSection('amenities')}>
          <Trees size={21} />
          <span>
            <strong>Amenities</strong>
            <small>
              {data.amenities.length
                ? `${data.amenities.length} facilities · see completion status`
                : 'Facility details and completion status'}
            </small>
          </span>
          <ChevronRight size={17} />
        </button>
        <button onClick={() => onSection('documents')}>
          <FileText size={21} />
          <span>
            <strong>Brochure & documents</strong>
            <small>
              {documents
                ? `${documents} selected for this project`
                : 'Plans and project information'}
            </small>
          </span>
          <ChevronRight size={17} />
        </button>
        <button onClick={() => onSection('nearby')}>
          <MapPin size={21} />
          <span>
            <strong>Nearby places</strong>
            <small>Explore the neighbourhood</small>
          </span>
          <ChevronRight size={17} />
        </button>
        <button onClick={() => onSection('about')}>
          <Info size={21} />
          <span>
            <strong>About the project</strong>
            <small>Description and project highlights</small>
          </span>
          <ChevronRight size={17} />
        </button>
      </div>
      <footer className={styles.location}>
        <MapPin size={16} />
        <span>{data.project.location_label || 'Location not supplied'}</span>
        {context ? (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${context.entrance[1]},${context.entrance[0]}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Directions to marked entrance <ArrowUpRight size={14} />
          </a>
        ) : data.project.directionsUrl ? (
          <a href={data.project.directionsUrl} target="_blank" rel="noopener noreferrer">
            Directions <ArrowUpRight size={14} />
          </a>
        ) : (
          <small>
            <Navigation size={12} />
            Entrance awaiting confirmation
          </small>
        )}
      </footer>
    </div>
  );
}
