---
type: Reference
title: App structure and screens
description: App.tsx owns all app state and switches between four screens with plain React state, without a navigation library.
tags: [architecture, screens, navigation]
resource: https://github.com/justtell-co/numberwright/blob/main/App.tsx
generated:
  by: claude-code/claude-opus-5-5
  at: "2026-11-28"
---

# Screen switching

`App.tsx` decides what to show:

1. If a game is open (`game` state set) → `GameScreen`.
2. Otherwise `menuScreen` picks `HomeScreen`, `SettingsScreen` or `HelpScreen`.

On Android, the hardware back button returns from Settings or Help to the home screen instead of closing the app (`BackHandler`). If the app ever needs deep links or a navigation stack, `AGENTS.md` says to adopt Expo Router with routes in `src/app/`.

# What App.tsx owns

| State | Purpose |
| --- | --- |
| `stats` | Solved count, score, streaks, best times, daily progress. See [Persistence](/architecture/persistence.md) |
| `game` | The open game: difficulty, plus for the daily puzzle its date, start time, saved moves and undos used |
| `today` | Today's date key, refreshed every 30 s so a new daily puzzle appears after midnight |
| `feedbackSettings` | Sound and haptics on/off. See [Sound and haptics](/architecture/feedback.md) |
| `themePreference` | System, Light or Dark. See [Theming](/architecture/theming.md) |

It also locks phones to portrait and wraps every screen in a centred column at most 640dp wide. See [Screen sizes and orientation](/architecture/screen-sizes.md).

On startup it also calls `initializeAds()` (see [Consent and SDK initialization](/ads/consent.md)).

# Screens

| Screen | File | What it shows |
| --- | --- | --- |
| Home | `src/screens/HomeScreen.tsx` | Title, help (?) and settings (gear) icons, daily puzzle card (play or continue, the result, or "not solved today"), practice levels with best times, stats row |
| Game | `src/screens/GameScreen.tsx` | Target, tiles, operators, move log, and icon buttons for Undo (`arrow-undo`), Reset (`refresh`), Hint (`bulb-outline`, with a badge showing the hints left, filled while a hint is showing) and Skip (`play-skip-forward`). The daily puzzle shows only Undo, with a badge for the one undo left; it reports each move and undo to `App.tsx` (`onDailyProgress`) and ends with "Out of moves" (`onDailyFailed`) when the undo is spent and the target is unreachable. A hint outlines the next move's tiles and operator in the `hint` color. When two tiles merge, the first slides onto the second and shrinks into it over `MERGE_MS` (220 ms) while the second swells slightly. Then the result tile pops in at the second tile's place. Input is ignored during the slide, the solve time is taken at the tap, and the animation is skipped when the device's Reduce motion setting is on. "Next puzzle" goes through the interstitial hook |
| Settings | `src/screens/SettingsScreen.tsx` | Appearance, Sound/Haptics switches, Contact us and Privacy policy links, Ad privacy choices (when required), app version; in development builds with the consent debug switch on, a Developer section with Reset ad consent ([Consent](/ads/consent.md)) |
| Help | `src/screens/HelpScreen.tsx` | Full how-to-play guide. Its numbers mirror `src/game/engine.ts` |

Shared components: `Button` (text, or an Ionicons `icon` with the label kept for screen readers), `NumberTile` (animated tile, 92dp by default, with a `size` prop for larger boards) and `ScreenHeader` (the "‹ Menu" header used by Settings and Help).

When engine rules or numbers change, update `HelpScreen.tsx` and [Rules and scoring](/game/rules-and-scoring.md) to match.
