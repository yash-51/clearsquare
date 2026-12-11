import { inventoryColors } from '@/features/inventory/model';

export type PlotStatusColors = typeof inventoryColors;

export const plotStatusPalettes = {
  original: inventoryColors,
  sageClay: {
    available: '#5fa878',
    sold: '#c7836c',
    hold: '#7199c2',
    unknown: '#aaa9a1',
  },
} satisfies Record<string, PlotStatusColors>;

export type PlotStatusPalette = keyof typeof plotStatusPalettes;

/** Shared scene and interaction colours. */
export const planPalette = {
  background: '#1c1d20',
  plot: '#e2dcc2',
  plotEdge: '#77796e',
  selected: '#edc479',
  selectedEdge: '#fff2ce',
  saved: '#c1b4df',
  road: '#535d60',
  roadEdge: '#a6afa8',
  roadShadow: '#293a36',
  roadMarking: '#e8e5d5',
  amenity: '#91ad70',
  amenityEdge: '#c1d49c',
} as const;
