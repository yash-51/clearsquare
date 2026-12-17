import { Layer, Source } from 'react-map-gl/maplibre';
import type { createTreeArtwork } from '../tree-artwork';
import { MapExtrusions } from './map-extrusions';
import { mapImageAtlas, useMapImages } from '../use-map-images';
import {
  canopyAtlasPath,
  canopyFrameSize,
  canopyImages,
  canopyPixelRatio,
  canopyReferenceZoom,
} from '../tree-sprites';

const loadCanopies = mapImageAtlas(
  canopyAtlasPath,
  canopyImages,
  canopyFrameSize,
  canopyPixelRatio,
);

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
  const canopies = useMapImages(
    loadCanopies,
    perspective && artwork.treeSprites.features.length > 0,
  );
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
      {perspective && (
        <MapExtrusions
          id={`${id}-solid`}
          volumes={artwork.treeVolumes}
          filter={canopies ? ['!=', ['get', 'canopySprite'], true] : undefined}
        />
      )}
      {canopies && (
        <Source id={`${id}-natural`} type="geojson" data={artwork.treeSprites}>
          <Layer
            id={`${id}-natural-crowns`}
            type="symbol"
            layout={{
              'icon-image': ['get', 'image'],
              'icon-anchor': 'bottom',
              'icon-pitch-alignment': 'viewport',
              'icon-rotation-alignment': 'viewport',
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
              'symbol-z-order': 'viewport-y',
              'icon-size': [
                'interpolate',
                ['exponential', 2],
                ['zoom'],
                canopyReferenceZoom - 10,
                ['*', ['get', 'scale'], 2 ** -10],
                canopyReferenceZoom + 4,
                ['*', ['get', 'scale'], 2 ** 4],
              ],
            }}
            paint={{ 'icon-opacity': opacity }}
          />
        </Source>
      )}
    </>
  );
}
