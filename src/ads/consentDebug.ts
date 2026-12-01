/**
 * Development-only switch for testing Google's consent (UMP) form outside the regions that get it.
 *
 * Set these in .env.development.local (git-ignored, and only loaded for development builds, so a
 * store build can never pick them up), then restart `npx expo start`:
 *
 *   EXPO_PUBLIC_ADS_DEBUG_GEOGRAPHY=EEA           # or US_STATE, or OTHER
 *   EXPO_PUBLIC_ADS_TEST_DEVICE_IDS=33BE2250B43518CCDA7DE426D04EE231
 *
 * On a physical phone UMP only honours the debug geography for registered test devices: run the
 * app once, then copy the hashed ID from the "UserMessagingPlatform" line in `adb logcat`.
 * Emulators are test devices automatically.
 *
 * Kept free of React Native imports so it can be unit tested.
 */

/** Names of AdsConsentDebugGeography members this switch can select. */
export type ConsentDebugGeography = 'EEA' | 'REGULATED_US_STATE' | 'OTHER';

export interface ConsentDebugSettings {
  geography: ConsentDebugGeography;
  testDeviceIds: string[];
}

const GEOGRAPHIES: Record<string, ConsentDebugGeography> = {
  EEA: 'EEA',
  US_STATE: 'REGULATED_US_STATE',
  REGULATED_US_STATE: 'REGULATED_US_STATE',
  OTHER: 'OTHER',
};

/**
 * Returns the consent debug settings, or null when they don't apply: in release builds (whatever
 * the environment says), when the geography is unset, or when it isn't one of the names above.
 */
export function readConsentDebugSettings(
  isDev: boolean,
  geography: string | undefined,
  testDeviceIds: string | undefined,
): ConsentDebugSettings | null {
  if (!isDev || !geography) return null;
  const resolved = GEOGRAPHIES[geography.trim().toUpperCase()];
  if (!resolved) {
    console.warn(`[ads] Unknown EXPO_PUBLIC_ADS_DEBUG_GEOGRAPHY "${geography}"; use EEA, US_STATE or OTHER.`);
    return null;
  }
  return {
    geography: resolved,
    testDeviceIds: (testDeviceIds ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean),
  };
}
