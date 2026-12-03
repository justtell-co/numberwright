---
type: Playbook
title: Release builds
description: Store builds are made locally, with no EAS; the Android upload key and real AdMob IDs stay outside the repo, and npm run release:android produces the signed .aab.
tags: [build, release, signing, android, ios, admob]
resource: https://github.com/justtell-co/numberwright/blob/main/scripts/release-android.js
generated:
  by: claude-code/claude-opus-5-5
  at: "2026-11-30"
---

# How releases work

Numberwright is built and signed on our own machines: Android on the Windows PC or the Mac, iOS on the Mac. There is no EAS account or `eas.json`. Two things never go in the repo:

| Secret | Where it lives | Read by |
| --- | --- | --- |
| Android upload keystore and its passwords | A `.jks` file outside the repo, plus four properties in `~/.gradle/gradle.properties`; backed up in the password manager | `plugins/withAndroidReleaseSigning.js` (Gradle) |
| Real AdMob IDs | `.env.release` in the repo root (git-ignored; template: `.env.release.example`) | `scripts/release-android.js` |

Every other build (development, local release APKs for testing) uses Google's test ad IDs. Expo doesn't load `.env.release` on its own: since SDK 58 it only loads `.env`, `.env.local` and the `.env.development` / `.env.production` variants.

Google Play uses **Play App Signing**: Google holds the app signing key, and our key is only the *upload key*. If the upload key is lost, the account owner can ask Google to reset it (Play Console → Test and release → App integrity), so a loss delays a release but doesn't strand the app.

# One-time setup: Android upload key

Do this on one machine, then copy the keystore to the other.

1. Create the keystore outside the repo (keytool comes with the JDK). Use a strong password and store it in the password manager. On Windows, in PowerShell (the VS Code default):

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\keystores"
keytool -genkeypair -v -storetype PKCS12 -keystore "$env:USERPROFILE\keystores\numberwright-upload.jks" -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

On the Mac:

```bash
mkdir -p ~/keystores
keytool -genkeypair -v -storetype PKCS12 -keystore ~/keystores/numberwright-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

Don't use `%USERPROFILE%` in PowerShell or Git Bash: only cmd.exe expands it, and the others create a folder literally named `%USERPROFILE%`.

2. Add the key to the user Gradle properties, `C:\Users\<you>\.gradle\gradle.properties` on Windows (`notepad "$env:USERPROFILE\.gradle\gradle.properties"`) or `~/.gradle/gradle.properties` on the Mac. Use forward slashes in the path. With PKCS12 the key password is the same as the store password.

```properties
NUMBERWRIGHT_UPLOAD_STORE_FILE=C:/Users/<you>/keystores/numberwright-upload.jks
NUMBERWRIGHT_UPLOAD_STORE_PASSWORD=<password>
NUMBERWRIGHT_UPLOAD_KEY_ALIAS=upload
NUMBERWRIGHT_UPLOAD_KEY_PASSWORD=<password>
```

3. Back up the `.jks` file and the password together in the password manager. Without the properties, release builds are signed with the debug key, which is fine on a test phone but rejected by Play.

The `ORG_GRADLE_PROJECT_<NAME>` environment variables work instead of the properties file, for example on a CI machine.

# One-time setup: AdMob IDs

Copy `.env.release.example` to `.env.release` and replace the placeholders with the IDs from the AdMob console: app IDs look like `ca-app-pub-…~…`, ad unit IDs like `ca-app-pub-…/…`. The Android release needs only the two Android values.

# Each Android release

1. Raise `android.versionCode` in `app.config.ts` (and `version` for a user-visible version change). Commit it.
2. Run `npm run release:android`. The script:
   * refuses to run without `.env.release`, with placeholders or Google's test IDs in it, or without the upload key properties
   * runs `npx expo prebuild --platform android --clean` and `gradlew bundleRelease --no-daemon` with the real IDs
   * fails if the bundle came out signed with the debug key, and prints the upload key's SHA-256
   * copies the bundle to `dist/numberwright-<version>-<versionCode>.aab` (git-ignored)
   * runs the clean prebuild again without the real IDs, so `android/` goes back to Google's test IDs and the next development build can't serve real ads. This step also runs when the Gradle build fails; if it can't finish, the script says so, and you run `npx expo prebuild --platform android --clean` yourself.
3. Upload the `.aab` from `dist/` in Play Console: start with **Testing → Internal testing**, then promote to production.

The build takes about 6–7 minutes on the Windows PC, including the final prebuild. Windows needs the setup in [Android builds on Windows](/build/android-local-build.md).

**Test builds after this.** With the key configured, local release APKs (`./gradlew assembleRelease`) are also signed with the upload key. A phone that has a debug-signed copy installed needs that copy uninstalled once before `adb install` works.

**Don't install the store bundle's ads on your own phone.** A build with the real AdMob IDs serves real ads, and tapping your own ads breaks AdMob policy. Test with normal builds, which use test ads, or add your phone as a test device in AdMob first.

# iOS releases (on the Mac)

1. Install Xcode, CocoaPods and Node 22, then `npm ci`.
2. Raise `ios.buildNumber` in `app.config.ts`.
3. Load the iOS AdMob IDs into the shell (`set -a; source .env.release; set +a`) and run `npx expo prebuild --platform ios --clean`.
4. Open `ios/Numberwright.xcworkspace` from that same shell (`open ios/Numberwright.xcworkspace`) so Xcode's bundling step sees the IDs, choose your team under Signing (automatic signing), then **Product → Archive** and upload from the Organizer.

This needs the paid Apple Developer account. Do the iOS items in [App Store privacy](/store/app-store-privacy.md) first. An `npm run release:ios` script can follow the Android one when iOS work starts.

# Version numbers

| Field | In `app.config.ts` | Rule |
| --- | --- | --- |
| `version` | `1.1.0` (Play: 1.0.0 was versionCode 1) | Shown to players and in Settings |
| `android.versionCode` | integer | Must go up with every Play upload |
| `ios.buildNumber` | string | Must go up with every App Store upload of the same `version` |

# Moving to EAS later

Nothing here blocks it. Upload the existing keystore with `eas credentials` instead of letting EAS make a new one, add an `eas.json` with the AdMob IDs as EAS environment variables, and choose whether version numbers stay in `app.config.ts` or move to EAS (`appVersionSource: remote`).
