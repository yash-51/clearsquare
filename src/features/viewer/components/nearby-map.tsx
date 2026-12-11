'use client';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Marker, Popup, useMap } from 'react-map-gl/maplibre';
import {
  GraduationCap,
  HeartPulse,
  Layers3,
  MapPin,
  ShoppingBag,
  BusFront,
  Utensils,
  X,
} from 'lucide-react';
import type { Point } from '@/lib/geometry';
import { categoryLabels } from '@/features/project-content/labels';
import { nearbyDistance, type MappedNearbyPlace } from '../nearby';
import { layoutNearbyCallouts, type NearbyCallout } from '../nearby-label-layout';
import styles from '../nearby.module.css';

const categories = {
  education: { icon: GraduationCap, color: '#b5a4e5' },
  healthcare: { icon: HeartPulse, color: '#ed9da2' },
  transport: { icon: BusFront, color: '#86cafa' },
  shopping: { icon: ShoppingBag, color: '#f3ae75' },
  food: { icon: Utensils, color: '#edc479' },
  other: { icon: MapPin, color: '#bdc4c4' },
};

export function NearbyMapMarkers({
  places,
  selected,
  onSelect,
  site,
}: {
  places: MappedNearbyPlace[];
  site: { name: string; position: Point };
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const { current: map } = useMap();
  const [labels, setLabels] = useState<NearbyCallout[]>([]);
  useEffect(() => {
    if (!map) return;
    const update = () => {
      const canvas = map.getContainer();
      const width = canvas.clientWidth,
        height = canvas.clientHeight;
      const compact = width <= 760;
      const top = compact ? (width > height ? 100 : 226) : 180;
      const points = [
        { id: 'project-site', ...map.project(site.position), width: 170, height: 32 },
        ...places
          .filter((p) => p.id !== selected)
          .map((place) => ({
            id: place.id,
            ...map.project([place.longitude, place.latitude]),
            width: 196,
            height: 70,
          })),
      ];
      const cards = layoutNearbyCallouts(
        points,
        {
          x: 12,
          y: top,
          width: width - 24,
          height: Math.max(0, height - top - 180),
        },
        [{ x: width - 66, y: compact ? 210 : height / 2 - 150, width: 66, height: 300 }],
      );
      // Store offsets from the pin, so map movement keeps each card geographically anchored.
      setLabels(
        cards.map((card) => {
          const point = points.find((p) => p.id === card.id)!;
          return { ...card, x: card.x - point.x, y: card.y - point.y };
        }),
      );
    };
    update();
    map.on('moveend', update);
    map.on('resize', update);
    return () => {
      map.off('moveend', update);
      map.off('resize', update);
    };
  }, [map, places, site.position[0], site.position[1], selected]);
  const chosen = places.find((place) => place.id === selected);
  const chosenPoint = chosen && map?.project([chosen.longitude, chosen.latitude]);
  const popupSide =
    chosenPoint && map && chosenPoint.x > map.getContainer().clientWidth / 2 ? 'right' : 'left';
  const popupVertical =
    chosenPoint && map && chosenPoint.y < map.getContainer().clientHeight / 2 ? 'top' : 'bottom';
  const siteLabel = labels.find((label) => label.id === 'project-site');
  return (
    <>
      <Marker longitude={site.position[0]} latitude={site.position[1]} anchor="center">
        <div
          className={`${styles.marker} ${styles.site}`}
          style={{ '--place-color': '#edc479' } as CSSProperties}
          data-labelled={Boolean(siteLabel)}
          role="img"
          aria-label={`${site.name} location`}
        >
          <span className={styles.pin}>
            <Layers3 size={17} />
          </span>
          {siteLabel && (
            <MapCallout label={siteLabel} name={site.name} icon={<Layers3 size={21} />} />
          )}
        </div>
      </Marker>
      {places.map((place) => {
        const { icon: Icon, color } = categories[place.category];
        const label = labels.find((label) => label.id === place.id);
        return (
          <Marker
            key={place.id}
            longitude={place.longitude}
            latitude={place.latitude}
            anchor="center"
          >
            <button
              className={styles.marker}
              style={{ '--place-color': color } as CSSProperties}
              aria-label={`Show nearby place: ${place.name}`}
              aria-pressed={selected === place.id}
              data-labelled={Boolean(label)}
              title={[place.name, nearbyDistance(place)].filter(Boolean).join(' · ')}
              onClick={(event) => {
                event.stopPropagation();
                onSelect(place.id);
              }}
            >
              <span className={styles.pin}>
                <Icon size={17} />
              </span>
              {label && (
                <MapCallout
                  label={label}
                  name={place.name}
                  icon={<Icon size={21} />}
                  distance={nearbyDistance(place)}
                />
              )}
            </button>
          </Marker>
        );
      })}
      {chosen && (
        <Popup
          longitude={chosen.longitude}
          latitude={chosen.latitude}
          anchor={`${popupVertical}-${popupSide}`}
          offset={28}
          closeButton={false}
          closeOnClick={false}
          focusAfterOpen={false}
          maxWidth="230px"
          className={styles.popup}
        >
          <article
            className={styles.placeCard}
            style={{ '--place-color': categories[chosen.category].color } as CSSProperties}
          >
            <button
              aria-label="Close nearby place details"
              className={styles.close}
              onClick={() => onSelect(null)}
            >
              <X size={16} />
            </button>
            <small>{categoryLabels[chosen.category]}</small>
            <strong>{chosen.name}</strong>
            <span>{nearbyDistance(chosen) || 'Distance not supplied'}</span>
            {chosen.description && <p>{chosen.description}</p>}
          </article>
        </Popup>
      )}
    </>
  );
}

function MapCallout({
  label,
  name,
  icon,
  distance,
}: {
  label: NearbyCallout;
  name: string;
  icon: ReactNode;
  distance?: string | null;
}) {
  const endX = Math.max(label.x, Math.min(label.x + label.width, 0));
  const endY = Math.max(label.y, Math.min(label.y + label.height, 0));
  return (
    <>
      <svg className={styles.stem} aria-hidden="true">
        <line x1="0" y1="0" x2={endX} y2={endY} />
      </svg>
      <span
        className={styles.callout}
        style={{
          left: `calc(50% + ${label.x}px)`,
          top: `calc(50% + ${label.y}px)`,
          width: label.width,
          height: label.height,
        }}
      >
        <span className={styles.placeIcon}>{icon}</span>
        <span className={styles.calloutText}>
          <strong>{name}</strong>
          {distance && <small>{distance}</small>}
        </span>
      </span>
    </>
  );
}

export function NearbyMapBar({
  places,
  selected,
  onSelect,
  onClose,
}: {
  places: MappedNearbyPlace[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
}) {
  return (
    <nav className={styles.mapBar} aria-label="Nearby places on the map">
      <div className={styles.mapChoices}>
        {places.length ? (
          <button aria-pressed={!selected} onClick={() => onSelect(null)}>
            <MapPin size={15} /> All nearby
          </button>
        ) : (
          <span className={styles.waiting}>Nearby map is unavailable</span>
        )}
        {places.map((place) => (
          <button
            key={place.id}
            aria-pressed={selected === place.id}
            onClick={() => onSelect(place.id)}
          >
            {place.name}
            {nearbyDistance(place) && <small>{nearbyDistance(place)}</small>}
          </button>
        ))}
      </div>
      <button
        className={styles.back}
        aria-label="Close nearby places and return to layout"
        title="Back to layout"
        onClick={onClose}
      >
        <X size={18} />
      </button>
    </nav>
  );
}
