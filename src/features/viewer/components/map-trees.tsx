import { Layer, Source } from 'react-map-gl/maplibre';
import type { createTreeArtwork } from '../tree-artwork';
import { MapExtrusions } from './map-extrusions';

export function MapTrees({
  id,
  artwork,
  perspective,
  opacity = 1,
}: {
  id: string;
  artwork: ReturnType<typeof createTreeArtwork>;
  perspective: boolean;
  opacity?: number;
}) {
  if (!artwork.trees.features.length) return null;
  return (
    <>
      <Source id={id} type="geojson" data={artwork.trees}>
        <Layer
          id={`${id}-crowns`}
          type="fill"
          filter={perspective ? ['==', ['get', 'shadow'], true] : ['all']}
          paint={{
            'fill-color': ['get', 'color'],
            'fill-opacity': ['*', ['get', 'opacity'], opacity],
          }}
        />
      </Source>
      {perspective && <MapExtrusions id={`${id}-solid`} volumes={artwork.treeVolumes} />}
    </>
  );
}
