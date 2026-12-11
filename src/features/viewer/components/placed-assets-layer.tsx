import { Layer, Source } from 'react-map-gl/maplibre';
import type { placedAssetArtwork } from '../placed-asset-artwork';
import { MapTrees } from './map-trees';
import { MapExtrusions } from './map-extrusions';

export function PlacedAssetsLayer({
  artwork,
  perspective,
}: {
  artwork: ReturnType<typeof placedAssetArtwork>;
  perspective: boolean;
}) {
  return (
    <>
      <Source id="placed-asset-ground" type="geojson" data={artwork.ground}>
        <Layer id="placed-asset-paving" type="fill" paint={{ 'fill-color': ['get', 'color'] }} />
      </Source>
      {perspective ? (
        <MapExtrusions id="placed-asset-structures" volumes={artwork.volumes} />
      ) : (
        <Source id="placed-asset-structures" type="geojson" data={artwork.volumes}>
          <Layer
            id="placed-asset-structure-footprint"
            type="fill"
            paint={{ 'fill-color': ['get', 'color'] }}
          />
        </Source>
      )}
      <MapTrees id="placed-asset-trees" artwork={artwork.planting} perspective={perspective} />
    </>
  );
}
