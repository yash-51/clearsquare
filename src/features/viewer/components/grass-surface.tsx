import { Layer, Source } from 'react-map-gl/maplibre';
import { grassColor, grassEdge, grassTexturePath, type grassArtwork } from '../grass-artwork';
import { mapImageAtlas, useMapImages } from '../use-map-images';

const loadHatch = mapImageAtlas('/viewer/landscaping-hatch.webp', ['landscape-straw-hatch'], 32, 2);
const tile = 'landscaping-leafy-grass';
const loadGrass = mapImageAtlas(grassTexturePath, [tile], 256, 2);

export function GrassSurface({
  surfaces,
}: {
  surfaces: ReturnType<typeof grassArtwork>['surfaces'];
}) {
  const hatched = useMapImages(loadHatch, true);
  const textured = useMapImages(loadGrass, true);
  return (
    <Source id="landscape-grass" type="geojson" data={surfaces}>
      <Layer
        id="landscape-grass-fill"
        type="fill"
        paint={{
          'fill-color': grassColor,
          'fill-outline-color': grassEdge,
        }}
      />
      {textured && (
        <Layer
          id="landscape-grass-texture"
          type="fill"
          paint={{
            'fill-pattern': tile,
            'fill-opacity': 0.39,
          }}
        />
      )}
      {hatched && (
        <Layer
          id="landscape-hatch"
          type="fill"
          paint={{ 'fill-pattern': 'landscape-straw-hatch' }}
        />
      )}
    </Source>
  );
}
