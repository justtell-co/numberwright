---
type: Playbook
title: Release checklist
description: Remaining steps before Numberwright's first production release on Google Play and the App Store.
tags: [store, release, checklist]
status: draft
generated:
  by: claude-code/claude-opus-5-5
  at: "2026-11-30"
---

# Done

* App ID `co.justtell.numberwright` on both platforms
* App icons (adaptive and themed on Android)
* Unneeded permissions removed (microphone, background audio, storage, draw-over-apps)
* AdMob interstitials with consent, Ad privacy choices and frequency cap
* Privacy policy updated for ads (2026-11-28)

# Before the first production build

- [x] Create the Android AdMob app and interstitial ad unit; put the IDs in `.env.release` ([Release builds](/build/release-build.md)) (2026-11-30; iOS is under App Store)
- [x] Create the Android upload keystore, add it to `~/.gradle/gradle.properties` and back it up ([Release builds](/build/release-build.md)) (2026-11-30)
- [ ] Optional: turn on AdMob's US state regulations message ([Consent](/ads/consent.md))
- [x] Test on a device: 3 practice solves plus 2 minutes, then "Next puzzle" shows a test interstitial, and closing it starts the next puzzle (2026-12-03)
- [x] Test the EEA consent form with debug geography ([Consent](/ads/consent.md)) (2026-11-30, after publishing the GDPR message in AdMob)
- [x] Test the Ad privacy choices row in Settings with debug geography: it reopens the consent form (2026-12-03)

# Google Play

- [x] App content forms: Ads, Advertising ID, Data safety, Target audience ([Google Play declarations](/store/google-play-declarations.md))
- [x] Privacy policy URL, with a deletion section (2026-11-30)
- [x] Content rating questionnaire (2026-12-03)
- [x] Store listing: paste the text and upload the graphics and screenshots from [Google Play store listing](/store/google-play-listing.md) (2026-12-03)
- [x] `npm run release:android` (versionCode 1), upload to Internal testing, test, then promote to production: submitted for production review 2026-12-03
- [x] `app-ads.txt` on `https://www.justtell.co` lists the AdMob publisher ID (2026-12-03; AdMob verifies it after the app is linked)
- [ ] After the production release: in AdMob, App settings → Add app store details to link the Play listing (the AdMob app was created as "not listed"; ad serving stays limited until it's linked and reviewed)

# App Store

- [ ] App Tracking Transparency, SKAdNetwork IDs, iOS AdMob IDs ([App Store privacy](/store/app-store-privacy.md))
- [ ] App Privacy labels in App Store Connect
- [ ] iOS build archived in Xcode on the Mac (needs a paid Apple Developer account)
