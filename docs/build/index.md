# Build

* [Local development](/build/development.md) - Install, run, lint and typecheck; Expo Go versus development builds.
* [App config](/build/app-config.md) - app.config.ts: app IDs, permissions, plugins and AdMob IDs from environment variables.
* [Android builds on Windows](/build/android-local-build.md) - Release APKs on this PC, long paths, the CMake plugin and installing on a phone.
* [Release builds](/build/release-build.md) - Store builds are made locally, with no EAS; the Android upload key and real AdMob IDs stay outside the repo, and npm run release:android produces the signed .aab.
* [Testing and CI](/build/testing.md) - Jest unit tests for the engine, stats and ad cap, and the GitHub Actions workflow that runs every check.
* [Generated assets](/build/generated-assets.md) - Icons and sounds come from scripts; regenerate rather than edit.
