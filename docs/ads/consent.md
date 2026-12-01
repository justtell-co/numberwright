---
type: Reference
title: Consent and SDK initialization
description: At startup the app gathers GDPR/UMP consent, then initializes the Mobile Ads SDK; failures never block the app.
tags: [ads, consent, gdpr, ump, privacy]
resource: https://github.com/justtell-co/numberwright/blob/main/src/ads/adInitialization.ts
generated:
  by: claude-code/claude-opus-5-5
  at: "2026-11-28"
---

# Startup sequence

`App.tsx` calls `initializeAds()` once. It returns a single shared `Promise<void>` that never rejects:

1. `AdsConsent.requestInfoUpdate()`, then `AdsConsent.loadAndShowConsentFormIfRequired()`. In the EEA, the UK and Switzerland this shows Google's consent form before any ad request. Elsewhere it shows nothing.
2. `AdsConsent.getConsentInfo()` sets `canRequestAds()` and `isPrivacyOptionsRequired()`. If step 1 failed, for example offline, consent from a previous session still applies.
3. **iOS App Tracking Transparency hook point.** It's a commented block. When adding ATT, request permission here, before the SDK starts.
4. `mobileAds().initialize()`, only when `canRequestAds()` is true.

Errors at any step are logged with an `[ads]` prefix and leave ads off for that session.

# Ad privacy choices

When `privacyOptionsRequirementStatus` is `REQUIRED`, **Settings → Support → Ad privacy choices** appears and calls `showAdPrivacyOptions()`, which opens `AdsConsent.showPrivacyOptionsForm()`. Google requires this so players can change their consent later. The privacy policy points players to it. See [Privacy policy](/store/privacy-policy.md).

Turning on AdMob's **US state regulations** message (AdMob console → Privacy & messaging) would make the row appear for players in those US states too, with no code change.

# Testing the consent form outside Europe

Development builds have a debug switch (`src/ads/consentDebug.ts`) that makes UMP behave as if the phone were in a regulated region. It changes no code and can't reach a store build.

1. Create `.env.development.local` in the repo root (git-ignored):

```bash
EXPO_PUBLIC_ADS_DEBUG_GEOGRAPHY=EEA
EXPO_PUBLIC_ADS_TEST_DEVICE_IDS=
```

   `EEA` shows the GDPR form. `US_STATE` acts as a regulated US state (needs AdMob's US state regulations message), and `OTHER` acts as a region with no regulation.
2. Restart `npx expo start` and open the app on the phone. UMP honours the debug geography only for test devices, so on a physical phone find the line from `UserMessagingPlatform` in `adb logcat` that gives the hashed device ID, put it in `EXPO_PUBLIC_ADS_TEST_DEVICE_IDS` (comma-separated for several phones), and restart again. Emulators are test devices automatically.
3. The form appears at startup. **Settings → Developer → Reset ad consent** forgets the answer and runs the startup sequence again, so the form shows again; **Ad privacy choices** appears once consent is required.

Development builds use Google's test app ID, so this shows Google's sample form, not our own message. To see our message, use the internal test build with a VPN to an EU country and clear the app's storage first.

**Why it can't reach a release.** `.env.development.local` is loaded only when `NODE_ENV` is `development`, so `npm run release:android` never inlines it. `readConsentDebugSettings` also returns null whenever `__DEV__` is false, and the Developer section and `resetAdConsentForTesting()` check `__DEV__` too. Tests: `src/ads/__tests__/consentDebug-test.ts`.
