import { ArrowUpRight, MapPin } from 'lucide-react';
import { categoryLabels } from '@/features/project-content/labels';
import {
  hasNearbyPosition,
  mappedNearbyPlaces,
  nearbyDistance,
  type ViewerNearbyPlace,
} from '../nearby';
import type { Bounds } from '@/features/maps/preview-model';
import styles from '../nearby.module.css';

export function NearbyPlaces({
  places,
  mapBounds,
  onShowMap,
}: {
  places: ViewerNearbyPlace[];
  mapBounds?: Bounds;
  onShowMap?: (id: string | null) => void;
}) {
  const located = mapBounds ? mappedNearbyPlaces(places, mapBounds) : [];
  return (
    <section className={styles.list}>
      <header>
        <h3>Explore nearby</h3>
        <p>Places around the project, selected by the developer.</p>
        {Boolean(onShowMap && located.length) && (
          <button className={styles.explore} onClick={() => onShowMap?.(null)}>
            <MapPin size={17} /> Explore on map <ArrowUpRight size={17} />
          </button>
        )}
      </header>
      {places.length ? (
        <ul>
          {places.map((place) => (
            <li key={place.id}>
              <small>{categoryLabels[place.category]}</small>
              <strong>{place.name}</strong>
              {nearbyDistance(place) && <span>{nearbyDistance(place)}</span>}
              {place.description && <p>{place.description}</p>}
              {hasNearbyPosition(place) ? (
                onShowMap && located.some((p) => p.id === place.id) ? (
                  <button className={styles.show} onClick={() => onShowMap(place.id)}>
                    <MapPin size={15} /> Show on map <ArrowUpRight size={15} />
                  </button>
                ) : (
                  <span>
                    {mapBounds
                      ? 'Outside the current map area.'
                      : 'Map view is not available for this preview.'}
                  </span>
                )
              ) : (
                <span>Map location has not been added yet.</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>Nearby places have not been added yet.</p>
      )}
    </section>
  );
}
