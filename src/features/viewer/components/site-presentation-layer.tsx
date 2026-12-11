import { Layer, Source } from 'react-map-gl/maplibre';
import type { createSitePresentation } from '../site-presentation';
import { MapTrees } from './map-trees';

export function SitePresentationLayer({
  site,
  landscaping,
  perspective,
}: {
  site: ReturnType<typeof createSitePresentation>;
  landscaping: boolean;
  perspective: boolean;
}) {
  return (
    <>
      {landscaping && (
        <MapTrees id="site-perimeter-trees" artwork={site} perspective={perspective} />
      )}
      <Source id="site-display-outline" type="geojson" data={site.outline}>
        <Layer
          id="site-outline-glow"
          type="line"
          paint={{ 'line-color': '#f9dc58', 'line-width': 7, 'line-opacity': 0.17 }}
        />
        <Layer
          id="site-outline-dashes"
          type="line"
          paint={{ 'line-color': '#ffe15c', 'line-width': 2, 'line-dasharray': [3, 2] }}
        />
      </Source>
    </>
  );
}
