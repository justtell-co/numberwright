# Log

## 2026-12-03

* **Creation:** Screen sizes and orientation: no manifest orientation lock (Play's large-screen recommendation); phones locked to portrait at runtime with `expo-screen-orientation`; a centred 640dp column on every screen and a larger, vertically centred game board on tall tablet windows.
* **Update:** App config, App structure and Testing updated to match.
* **Update:** App config and Release builds: version 1.1.0, Android versionCode 2 for the next Play upload.
* **Update:** Daily puzzle: one undo, no Reset or hints; the board and undo are saved so reopening continues it; out of moves with the undo spent ends the day unsolved and resets the day streak. Rules and scoring, Persistence, App structure and Testing updated to match.
* **Update:** Release checklist: device ad tests, content rating, store listing and `app-ads.txt` done; version 1 submitted for Google Play production review.

## 2026-12-01

* **Update:** Release checklist: Android AdMob app and EEA consent form test done; store listing assets ready to upload.
* **Update:** Release builds: `npm run release:android` copies the bundle to `dist/` and then regenerates `android/` with Google's test AdMob IDs, also when the build fails.

## 2026-11-30

* **Creation:** Google Play store listing: app name, short and full description, category, graphics and screenshots for the main store listing.
* **Update:** Generated assets: `make-icons.py` also writes the Play icon and feature graphic to `store/google-play/`; new `store-screenshot.py` captures phone screenshots at 1080×1920 (9:16).
* **Update:** Consent and SDK initialization: development builds have a consent debug switch (`EXPO_PUBLIC_ADS_DEBUG_GEOGRAPHY` in `.env.development.local`) and a Settings → Developer → Reset ad consent row.
* **Update:** App structure and Testing: the Developer section in Settings and `consentDebug-test.ts`.
* **Creation:** Release builds: local signed builds with no EAS; upload key in Gradle properties, real AdMob IDs in `.env.release`, `npm run release:android`.
* **Deletion:** EAS builds: `eas.json` removed. App config, Android builds on Windows, Local development, AdMob integration, Overview, App Store privacy and the release checklist updated to match.
* **Update:** Google Play declarations: Data safety now matches the submitted form, whose Play Console export is stored as `store/google-play-data-safety.csv` for re-import.
* **Update:** Privacy policy: the live policy now has a "Deleting your data" paragraph in section 5, linked as `/privacy#deleting-your-data` for the Play Data safety deletion URL.

## 2026-11-28

* **Update:** App structure: merging two tiles now animates the first tile sliding into the second.
* **Update:** Rules and scoring: Hint now highlights only the next move (number, operator, number) with rising chimes, 3 per puzzle, solved from the current board. Daily puzzle, Sound and haptics, App structure, Theming, Generated assets and Testing updated to match.
* **Update:** App structure: the game screen's Undo, Reset, Hint and Skip buttons are now icons.
* **Creation:** Testing and CI: Jest unit tests and the GitHub Actions workflow.
* **Update:** Added `npm run docs:check` (scripts/check-docs.js) and documented the bundle conventions and the code-to-docs map in AGENTS.md.
* **Creation:** Documentation bundle created in OKF v0.3 format, covering architecture, game rules, ads, builds and store submission.
* **Creation:** Added Google Play declarations (Ads, Advertising ID, Data safety, Target audience) and App Store privacy guidance for the AdMob release.
