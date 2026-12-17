import { useEffect, useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';
import type { Map, StyleImageSource } from 'maplibre-gl';

type StyleImage = { name: string; pixels: StyleImageSource; pixelRatio: number };

export function mapImageAtlas(
  src: string,
  names: readonly string[],
  size: number,
  pixelRatio: number,
) {
  let pending: Promise<StyleImage[]> | undefined;
  return () => {
    pending ??= (async () => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = size * names.length;
      canvas.height = size;
      if (image.width !== canvas.width || image.height !== canvas.height)
        throw new Error('Unexpected map atlas dimensions');
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Map image decoding requires a 2D canvas');
      context.drawImage(image, 0, 0);
      return names.map((name, index) => ({
        name,
        pixels: context.getImageData(index * size, 0, size, size),
        pixelRatio,
      }));
    })().catch((error) => {
      pending = undefined;
      throw error;
    });
    return pending;
  };
}

export function useMapImages(load: () => Promise<StyleImage[]>, enabled: boolean) {
  const map = useMap().current?.getMap();
  const [installedOn, setInstalledOn] = useState<Map>();

  useEffect(() => {
    if (!map || !enabled) return;
    let cancelled = false;
    let images: StyleImage[] | undefined;

    function register() {
      if (!map || !images || !map.getStyle()) return;
      for (const { name, pixels, pixelRatio } of images) {
        if (!map.hasImage(name)) map.addImage(name, pixels, { pixelRatio });
      }
      setInstalledOn(map);
    }

    map.on('styledata', register);
    void load()
      .then((loaded) => {
        if (cancelled) return;
        images = loaded;
        register();
      })
      .catch(() => {
        // The map keeps its original fills and tree geometry when an image is unavailable.
      });
    return () => {
      cancelled = true;
      map.off('styledata', register);
    };
  }, [enabled, load, map]);

  return Boolean(enabled && map && map === installedOn);
}
