---
type: Playbook
title: Generated assets
description: App icons and sound effects are produced by dependency-free Python scripts; edit the scripts and regenerate instead of editing the files.
tags: [build, assets, icons, sounds]
generated:
  by: claude-code/claude-opus-5-5
  at: "2026-11-28"
---

# Icons

`python scripts/make-icons.py` writes, in `assets/`:

| File | Size | Use |
| --- | --- | --- |
| `icon.png` | 1024, opaque | iOS and main app icon |
| `android-icon-foreground.png` | 1024, transparent | Adaptive icon foreground, kept inside the circular mask |
| `android-icon-background.png` | 1024, solid `#0F1226` | Adaptive icon background |
| `android-icon-monochrome.png` | 1024, transparent | Android 13+ themed icon (operators cut out) |
| `splash-icon.png` | 1024, transparent | Not yet referenced by the config |
| `favicon.png` | 48 | Web |

The design is a 2×2 grid of tiles showing + − × ÷ in the dark palette's colors. The script uses no libraries and takes about 7 s. Run `npx expo prebuild` afterwards to regenerate the native icon resources.

The same run writes the Google Play listing graphics to `store/google-play/`:

| File | Size | Use |
| --- | --- | --- |
| `icon-512.png` | 512, opaque | Play's hi-res app icon (the `icon.png` design) |
| `feature-graphic.png` | 1024×500, opaque | Play's feature graphic: the four tiles in a row over faint scattered tiles, no text |

# Store screenshots

`python scripts/store-screenshot.py <name>` captures the connected Android phone's screen with `adb` into `store/google-play/screenshots/<name>.png`. It crops the screen to 1:2 (removing the status bar, `--top`, default 180 px for the Pixel 9, and the gesture bar), scales it to 960×1920 and pads both sides with the screen's background color, giving the 1080×1920 (9:16) Play needs for promotion eligibility. `--from <file.png>` re-processes a 1:2 PNG the script wrote earlier. Launch the development build without the dev tools button first (the `run:android` URL with `__expo_disable_fab=1`). Which screens to capture: [Google Play store listing](/store/google-play-listing.md).

# Sounds

`python scripts/make-sounds.py` writes the nine WAVs in `assets/sounds/` (`tap`, `op`, `combine`, `error`, `undo`, `win`, `hint1`–`hint3`). See [Sound and haptics](/architecture/feedback.md).
