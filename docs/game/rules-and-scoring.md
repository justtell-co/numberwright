---
type: Reference
title: Rules and scoring
description: Players merge tiles with + − × ÷ to reach the target; results must stay positive whole numbers; score is a level base plus a speed bonus.
tags: [game, rules, scoring, engine]
resource: https://github.com/justtell-co/numberwright/blob/main/src/game/engine.ts
generated:
  by: claude-code/claude-opus-5-5
  at: "2026-11-28"
---

# Moves

Tap a number, then an operator, then a second number. The two tiles merge into one tile holding the result. A puzzle is solved when a move produces the target exactly. Not every tile has to be used.

`apply(a, op, b)` in `src/game/engine.ts` rejects a move (returns `null`) when:

* subtraction gives zero or less (`a − b` must be greater than 0)
* division isn't exact (`a % b` must be 0)

# Difficulty levels

| Level | Tiles | Big numbers (25/50/75/100) | Operators | Target range | Solution steps |
| --- | --- | --- | --- | --- | --- |
| Easy | 5 | 0 | + − × | 10–60 | 2–3 |
| Medium | 6 | 1 | + − × ÷ | 50–300 | 3–4 |
| Hard | 6 | 2 | + − × ÷ | 101–999 | 4–5 |

Small tiles are 1–10. These values live in `DIFFICULTIES`.

# Generation

`generatePuzzle` deals tiles, then builds a target by applying random valid operations, so **every puzzle has at least one solution**. Hints start from that solution (see Hints below). A candidate is rejected when:

* it uses a trivial step (× or ÷ by 1, or a result equal to one of its inputs)
* the target falls outside the level's range, or is already on the board
* after removing steps that don't feed the final result, it has fewer than the level's minimum steps

# Hints

Hints are for practice puzzles only; the daily puzzle has none (see [Daily puzzle](/game/daily-puzzle.md)). The player gets `MAX_HINTS` (3) hints per puzzle. A hint never shows the whole solution. It highlights the next move only, one part at a time, 450 ms apart (`HINT_STEP_MS` in `src/screens/GameScreen.tsx`): the first number, then the operator, then the second number. Each highlight plays a chime a step higher than the last (`hint1`–`hint3`, see [Sound and haptics](/architecture/feedback.md)). The highlights stay until the player makes a move, undoes or resets.

The move comes from `solve(values, target, plan)` in `src/game/engine.ts`, run on the tiles currently on the board:

* It is a depth-first search over every valid move. Tile sets with no solution are remembered, so even an unsolvable board of 6 tiles takes milliseconds.
* Steps in `plan` are tried first. The game screen starts with the generator's solution as the plan and replaces it with each hint's route, so hints in a row follow one route as long as the player does.
* If the player's moves have made the target unreachable, Hint shows a message asking them to undo, and no hint is used up.

# Scoring

```
score = base + 2 × max(0, 60 − seconds)     base: Easy 50, Medium 100, Hard 200
```

Using any hints, whether one or three, cuts that puzzle's score to a quarter, rounded. Undo is unlimited on practice puzzles and limited to one on the daily puzzle, which also has no Reset. Skip (practice only) deals a new puzzle and resets the practice streak. Best times are kept per level.

# Keep in sync

`src/screens/HelpScreen.tsx` repeats these rules and numbers for players. Update it whenever this logic changes.
