import { Layer, Source } from 'react-map-gl/maplibre';
import type { FeatureCollection, Polygon } from 'geojson';
import type { FilterSpecification } from 'maplibre-gl';

export function MapExtrusions({
  id,
  volumes,
  filter = ['all'],
}: {
  id: string;
  volumes: FeatureCollection<Polygon>;
  filter?: FilterSpecification;
}) {
  return (
    <Source id={id} type="geojson" data={volumes}>
      <Layer
        id={`${id}-volumes`}
        type="fill-extrusion"
        filter={filter}
        paint={{
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-base': ['get', 'base'],
          'fill-extrusion-height': ['get', 'height'],
        }}
      />
    </Source>
  );
}
