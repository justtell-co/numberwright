export type Op = '+' | '−' | '×' | '÷';
export const OPS: Op[] = ['+', '−', '×', '÷'];

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Tile {
  id: string;
  value: number;
}

export interface Step {
  a: number;
  op: Op;
  b: number;
  result: number;
}

export interface Puzzle {
  numbers: number[];
  target: number;
  /** One known way to reach the target (from generation). */
  solution: Step[];
}

interface DifficultyConfig {
  tileCount: number;
  bigCount: number;
  targetMin: number;
  targetMax: number;
  minSteps: number;
  maxSteps: number;
  ops: Op[];
}

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  easy: { tileCount: 5, bigCount: 0, targetMin: 10, targetMax: 60, minSteps: 2, maxSteps: 3, ops: ['+', '−', '×'] },
  medium: { tileCount: 6, bigCount: 1, targetMin: 50, targetMax: 300, minSteps: 3, maxSteps: 4, ops: OPS },
  hard: { tileCount: 6, bigCount: 2, targetMin: 101, targetMax: 999, minSteps: 4, maxSteps: 5, ops: OPS },
};

const BIG = [25, 50, 75, 100];

/** Applies an operation. Returns null if the result is not a positive integer. */
export function apply(a: number, op: Op, b: number): number | null {
  switch (op) {
    case '+':
      return a + b;
    case '−':
      return a - b > 0 ? a - b : null;
    case '×':
      return a * b;
    case '÷':
      return b !== 0 && a % b === 0 ? a / b : null;
  }
}

type Rng = () => number;

function pick<T>(arr: T[], rng: Rng): T {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle<T>(arr: T[], rng: Rng): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function dealNumbers(cfg: DifficultyConfig, rng: Rng): number[] {
  const bigs = shuffle(BIG, rng).slice(0, cfg.bigCount);
  const smalls: number[] = [];
  while (smalls.length < cfg.tileCount - cfg.bigCount) {
    smalls.push(1 + Math.floor(rng() * 10));
  }
  return shuffle([...bigs, ...smalls], rng);
}

/** Tries to build a target by combining tiles at random, keeping results valid. */
function tryBuild(numbers: number[], cfg: DifficultyConfig, rng: Rng): { target: number; solution: Step[] } | null {
  let pool = [...numbers];
  const steps: Step[] = [];
  const stepCount = cfg.minSteps + Math.floor(rng() * (cfg.maxSteps - cfg.minSteps + 1));

  for (let s = 0; s < stepCount && pool.length > 1; s++) {
    const i = Math.floor(rng() * pool.length);
    let j = Math.floor(rng() * (pool.length - 1));
    if (j >= i) j++;
    let a = pool[i];
    let b = pool[j];
    const op = pick(cfg.ops, rng);
    if ((op === '−' || op === '÷') && a < b) [a, b] = [b, a];
    // Skip trivial moves that don't make the puzzle more interesting.
    if ((op === '×' || op === '÷') && (a === 1 || b === 1)) return null;
    const result = apply(a, op, b);
    if (result === null || result === a || result === b) return null;
    steps.push({ a, op, b, result });
    pool = pool.filter((_, k) => k !== i && k !== j);
    pool.push(result);
  }

  const target = steps.length ? steps[steps.length - 1].result : NaN;
  if (target < cfg.targetMin || target > cfg.targetMax) return null;
  // The target shouldn't already be on the board.
  if (numbers.includes(target)) return null;
  const solution = pruneSteps(steps);
  // Make sure the puzzle still takes enough real moves after pruning.
  if (solution.length < cfg.minSteps) return null;
  return { target, solution };
}

/** Drops steps whose results never feed into the final step. */
function pruneSteps(steps: Step[]): Step[] {
  const needed: number[] = [steps[steps.length - 1].result];
  const kept: Step[] = [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const idx = needed.indexOf(steps[i].result);
    if (idx === -1) continue;
    needed.splice(idx, 1);
    needed.push(steps[i].a, steps[i].b);
    kept.unshift(steps[i]);
  }
  return kept;
}

export function generatePuzzle(difficulty: Difficulty, rng: Rng = Math.random): Puzzle {
  const cfg = DIFFICULTIES[difficulty];
  for (let attempt = 0; attempt < 5000; attempt++) {
    const numbers = dealNumbers(cfg, rng);
    for (let k = 0; k < 20; k++) {
      const built = tryBuild(numbers, cfg, rng);
      if (built) return { numbers, ...built };
    }
  }
  // Extremely unlikely fallback: a simple sum puzzle.
  const numbers = dealNumbers(cfg, rng);
  const [a, b] = numbers;
  return { numbers, target: a + b, solution: [{ a, op: '+', b, result: a + b }] };
}

/** Hints a player can use on one puzzle. */
export const MAX_HINTS = 3;

function sameStep(x: Step, y: Step): boolean {
  if (x.op !== y.op || x.result !== y.result) return false;
  if (x.a === y.a && x.b === y.b) return true;
  // + and × don't care about order.
  return (x.op === '+' || x.op === '×') && x.a === y.b && x.b === y.a;
}

/**
 * Finds a way to reach `target` from the tiles in `values`, or null if there is none.
 * Returns [] when a tile already equals the target. Steps from `plan` are tried first, so
 * the result follows the plan wherever it still works from here (used to keep hints consistent).
 */
export function solve(values: number[], target: number, plan: Step[] = []): Step[] | null {
  if (values.includes(target)) return [];
  // Tile sets already proven to have no solution; the order of tiles doesn't matter.
  const dead = new Set<string>();

  const search = (pool: number[]): Step[] | null => {
    if (pool.length < 2) return null;
    const key = [...pool].sort((x, y) => x - y).join(',');
    if (dead.has(key)) return null;

    const moves: { i: number; j: number; step: Step }[] = [];
    for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        const [hi, lo] = pool[i] >= pool[j] ? [pool[i], pool[j]] : [pool[j], pool[i]];
        for (const op of OPS) {
          // × and ÷ by 1 change nothing, so they never help.
          if ((op === '×' || op === '÷') && lo === 1) continue;
          const result = apply(hi, op, lo);
          if (result !== null) moves.push({ i, j, step: { a: hi, op, b: lo, result } });
        }
      }
    }
    const inPlan = (s: Step) => plan.some((p) => sameStep(p, s));
    moves.sort((x, y) => Number(inPlan(y.step)) - Number(inPlan(x.step)));

    for (const { i, j, step } of moves) {
      if (step.result === target) return [step];
      const rest = search([...pool.filter((_, k) => k !== i && k !== j), step.result]);
      if (rest) return [step, ...rest];
    }
    dead.add(key);
    return null;
  };

  return search(values);
}

export function formatStep(s: Step): string {
  return `${s.a} ${s.op} ${s.b} = ${s.result}`;
}

let idCounter = 0;
export function makeTile(value: number): Tile {
  idCounter += 1;
  return { id: `t${idCounter}`, value };
}

/** Score for a solve: harder and faster earns more. */
export function scoreFor(difficulty: Difficulty, seconds: number, usedHint: boolean): number {
  const base = { easy: 50, medium: 100, hard: 200 }[difficulty];
  const timeBonus = Math.max(0, 60 - seconds);
  const total = base + timeBonus * 2;
  return usedHint ? Math.round(total / 4) : total;
}

/** Deterministic random number generator (mulberry32) seeded from a string. */
export function seededRng(seed: string): () => number {
  // FNV-1a hash of the seed string gives the 32-bit starting state.
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The player's local calendar date as YYYY-MM-DD. */
export function localDateKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** The calendar date before `dateKey`, as YYYY-MM-DD. */
export function previousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return localDateKey(new Date(y, m - 1, d - 1));
}

export const DAILY_DIFFICULTY: Difficulty = 'medium';

/** Undos allowed on the daily puzzle. It has no Reset and no hints, so trial and error is limited. */
export const DAILY_UNDOS = 1;

/** A move as the player made it: the board positions of the first and second tile at that moment. */
export interface Move {
  first: number;
  op: Op;
  second: number;
}

/**
 * Plays a move on a board of tile values, the way the game screen does: the first tile goes away
 * and the second becomes the result. Returns null if the move isn't valid on this board.
 */
export function applyMove(values: number[], { first, op, second }: Move): { values: number[]; step: Step } | null {
  const a = values[first];
  const b = values[second];
  if (a === undefined || b === undefined || first === second) return null;
  const result = apply(a, op, b);
  if (result === null) return null;
  const next = values.map((v, i) => (i === second ? result : v)).filter((_, i) => i !== first);
  return { values: next, step: { a, op, b, result } };
}

/**
 * The boards a list of moves passes through, starting with `numbers` itself. Used to restore a
 * daily puzzle the player left; stops at the first move that doesn't fit (for example saved data
 * from an older version).
 */
export function replayMoves(numbers: number[], moves: Move[]): { values: number[]; steps: Step[] }[] {
  const boards = [{ values: numbers, steps: [] as Step[] }];
  for (const move of moves) {
    const last = boards[boards.length - 1];
    const next = applyMove(last.values, move);
    if (!next) break;
    boards.push({ values: next.values, steps: [...last.steps, next.step] });
  }
  return boards;
}

/**
 * The daily puzzle for a date: everyone gets the same one on the same calendar day.
 * It depends on the generator above, so changing generatePuzzle changes daily puzzles.
 */
export function dailyPuzzle(dateKey: string): Puzzle {
  return generatePuzzle(DAILY_DIFFICULTY, seededRng(`numberwright-daily-${dateKey}`));
}
