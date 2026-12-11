import type { StyleSpecification } from 'maplibre-gl';

/** GPU paint expressions reuse the existing tile source; zooming needs no React updates. */
export function withSatelliteFocus(style: StyleSpecification, projectZoom: number | null) {
  if (projectZoom === null || !Number.isFinite(projectZoom)) return style;
  return {
    ...style,
    layers: style.layers.map((layer) =>
      layer.id === 'satellite' && layer.type === 'raster'
        ? {
            ...layer,
            paint: {
              ...layer.paint,
              'raster-saturation': [
                'interpolate',
                ['linear'],
                ['zoom'],
                projectZoom - 1.6,
                0,
                projectZoom - 0.2,
                -0.92,
                projectZoom + 0.6,
                -1,
              ],
              'raster-brightness-max': [
                'interpolate',
                ['linear'],
                ['zoom'],
                projectZoom - 1.6,
                1,
                projectZoom - 0.2,
                0.38,
                projectZoom + 0.6,
                0.29,
              ],
            },
          }
        : layer,
    ),
  } satisfies StyleSpecification;
}
