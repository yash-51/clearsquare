import type { ViewerData } from '../model';
import { amenityLabels } from '@/features/project-content/labels';
import styles from '../viewer.module.css';

export function AmenityList({ amenities }: { amenities: ViewerData['amenities'] }) {
  return (
    <section>
      <h3>Amenities</h3>
      {amenities.length ? (
        <ul className={styles.contentList}>
          {amenities.map((amenity) => (
            <li key={amenity.id}>
              <div>
                <strong>{amenity.name}</strong>
                <span className={styles.badge}>{amenityLabels[amenity.status]}</span>
              </div>
              {amenity.description && <p>{amenity.description}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>No amenity details have been supplied for this edition.</p>
      )}
      <p className={styles.disclosure}>
        Refer to each facility’s stated status. Landscaping is illustrative and does not indicate
        completion. Facility symbols and their arrangement on the map are illustrative; actual
        positions have not been marked.
      </p>
    </section>
  );
}
