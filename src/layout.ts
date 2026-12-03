import { useWindowDimensions } from 'react-native';

/**
 * Screen-size rules for phones, tablets and foldables. Every screen sits in a centred column at
 * most CONTENT_MAX_WIDTH wide, so a tablet looks like a large phone with background either side.
 */
export const CONTENT_MAX_WIDTH = 640;

/** Android's tablet threshold: a smallest width of 600dp or more. Below it the app stays portrait. */
export const TABLET_MIN_WIDTH = 600;

/** Window height from which the game board gets larger tiles and is centred vertically. */
const ROOMY_MIN_HEIGHT = 900;

export interface Layout {
  /** True on screens narrower than 600dp in both directions: phones, which are locked to portrait. */
  isPhone: boolean;
  /** True when the window is tall enough for the larger game board (tablets in portrait). */
  roomy: boolean;
}

/** True for a window this size on a phone (smallest side below 600dp). */
export function isPhoneSize(width: number, height: number): boolean {
  return Math.min(width, height) < TABLET_MIN_WIDTH;
}

export function layoutFor(width: number, height: number): Layout {
  return {
    isPhone: isPhoneSize(width, height),
    roomy: width >= TABLET_MIN_WIDTH && height >= ROOMY_MIN_HEIGHT,
  };
}

export function useLayout(): Layout {
  const { width, height } = useWindowDimensions();
  return layoutFor(width, height);
}
