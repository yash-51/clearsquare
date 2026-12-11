import { Layer, Marker, Source } from 'react-map-gl/maplibre';
import type { FilterSpecification } from 'maplibre-gl';
import type { createAmenityAssets } from '../amenity-assets';
import { amenityLabels } from '@/features/project-content/labels';
import styles from '../amenity-assets.module.css';
import { MapExtrusions } from './map-extrusions';

export function AmenityAssetsLayer({
  artwork,
  visibleAssets,
  visibleLabels,
  perspective,
  onAmenities,
}: {
  artwork: ReturnType<typeof createAmenityAssets>;
  visibleAssets: string[];
  visibleLabels: string[];
  perspective: boolean;
  onAmenities?: () => void;
}) {
  const filter: FilterSpecification = ['in', ['get', 'amenityId'], ['literal', visibleAssets]];
  return (
    <>
      {perspective ? (
        <MapExtrusions id="amenity-facility-solid" volumes={artwork.volumes} filter={filter} />
      ) : (
        <Source id="amenity-facility-artwork" type="geojson" data={artwork.shapes}>
          <Layer
            id="amenity-facility-symbols"
            type="fill"
            filter={filter}
            paint={{ 'fill-color': ['get', 'color'] }}
          />
        </Source>
      )}
      {artwork.assets
        .filter((asset) => visibleLabels.includes(asset.id))
        .map((asset) => (
          <Marker
            key={asset.id}
            longitude={asset.position[0]}
            latitude={asset.position[1]}
            anchor="top"
            offset={[0, 14]}
          >
            <button
              className={styles.label}
              onClick={(event) => {
                event.stopPropagation();
                onAmenities?.();
              }}
              aria-label={`${asset.name}, ${amenityLabels[asset.status]}. View amenities. Official facility positions are not marked.`}
            >
              <strong>{asset.name}</strong>
              <span data-status={asset.status}>{amenityLabels[asset.status]}</span>
              <small>Illustrative position</small>
            </button>
          </Marker>
        ))}
    </>
  );
}
