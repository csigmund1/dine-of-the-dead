import type { Lobe } from '../../../sim/skillNodes';

/** The brain's own palette colours, beside the shelf's INK, PAPER and GOLD (shelf/pixels.ts). */
export const WHITE = '#f3f6ef';
export const DEEP_RED = '#5c1420';
export const RED = '#9e2834';
export const PLUM = '#2a1f33';
export const LIGHT_PLUM = '#47304f';
export const YELLOW = '#f0cf4e';
export const BRONZE = '#957e54';
export const DUST = '#d3c1ad';

/** Each lobe's colour, from its deepest shadow to the glint. */
export const LOBE_TONES: Record<Lobe, readonly [string, string, string, string, string, string]> = {
  kitchen: ['#5a2412', '#a2401c', '#e07228', '#f5a947', '#fde3a0', WHITE],
  service: ['#373e5d', '#455f87', '#779abd', '#abbecf', '#d9e0e4', WHITE],
  dining: ['#5e3a22', '#8a5a32', '#b98550', '#f0cf4e', '#fde3a0', WHITE],
  street: ['#1f3324', '#35552f', '#5a7f3a', '#8aaa4a', '#c1d26a', WHITE],
};
/** Each lobe's colour for lights and words, and the dark behind a node that is in reach. */
export const LOBE_COLORS: Record<Lobe, { light: string; main: string; deep: string }> = {
  kitchen: { light: '#f5a947', main: '#e07228', deep: '#5a2412' },
  service: { light: '#abbecf', main: '#779abd', deep: '#191c37' },
  dining: { light: '#fde3a0', main: '#f0cf4e', deep: '#5a2412' },
  street: { light: '#c1d26a', main: '#8aaa4a', deep: '#1f3324' },
};

/** A colour as one pixel of an ImageData's buffer, on the little-endian machines there are. */
export function packed(color: string): number {
  const n = parseInt(color.slice(1), 16);
  return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
}

/** A steady number from 0 to 1 for every whole number, for shapes that look random but stay. */
export function steady(n: number, seed = 0): number {
  const v = Math.sin(n * 91.7 + seed * 37.3) * 4375.5;
  return v - Math.floor(v);
}
