---
type: Reference
title: Screen sizes and orientation
description: Phones are locked to portrait at runtime; tablets and foldables rotate freely and get a centred column with a larger game board when there is room.
tags: [architecture, layout, tablet, orientation]
resource: https://github.com/justtell-co/numberwright/blob/main/src/layout.ts
generated:
  by: claude-code/claude-opus-5-5
  at: "2026-12-03"
---

# Orientation

`app.config.ts` sets `orientation: 'default'`, so the Android manifest has no `screenOrientation` lock. From Android 16, apps targeting API 36 have orientation and resizability restrictions ignored on screens with a smallest width of 600dp or more, and Play Console flags a manifest portrait lock as a large-screen issue.

Instead, `App.tsx` calls `ScreenOrientation.lockAsync` (`expo-screen-orientation`) whenever the window size changes:

| Device | Smallest width | Lock |
| --- | --- | --- |
| Phone | below 600dp | `PORTRAIT_UP` |
| Tablet, unfolded foldable | 600dp or more | `DEFAULT` (rotates freely) |

A phone held sideways at launch can show landscape for a moment before the lock applies. `expo-screen-orientation` is a native module, so adding it needed a new development build.

# Layout

The rules live in `src/layout.ts` (`layoutFor`, `useLayout`):

| Rule | Value | Effect |
| --- | --- | --- |
| `CONTENT_MAX_WIDTH` | 640dp | `App.tsx` wraps every screen in a centred column this wide, so a tablet shows a large-phone layout with background either side |
| `isPhone` | smallest side below 600dp | Portrait lock, above |
| `roomy` | window at least 600dp wide and 900dp tall (tablets in portrait) | The game uses 124dp tiles, 84dp operators and a larger target, and centres the board vertically with room for the move log below it. The home screen keeps the help and settings icons at the top and groups the sections in the middle of the space below |

Tablets in landscape (about 800dp tall) aren't roomy and use the phone-sized board inside the column. The game grid is at most three tiles wide in both sizes. Game state survives rotation because rotating doesn't remount `GameScreen`.

# Checking

The Pixel Tablet emulator (2560×1600, 1280×800dp) covers both tablet layouts. Rotate it with `adb shell settings put system user_rotation 0|1` while `accelerometer_rotation` is 0. On a phone emulator the same command should leave the app in portrait.
