import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, Text, View } from 'react-native';
import { useInterstitialAd } from '../ads/useInterstitialAd';
import { Button } from '../components/Button';
import { MergeMotion, NumberTile } from '../components/NumberTile';
import {
  apply,
  dailyPuzzle,
  Difficulty,
  formatStep,
  generatePuzzle,
  makeTile,
  MAX_HINTS,
  Op,
  OPS,
  Puzzle,
  scoreFor,
  solve,
  Step,
  Tile,
} from '../game/engine';
import { feedback, HINT_EVENTS } from '../feedback';
import { makeStyles, useColors } from '../theme';

interface Props {
  difficulty: Difficulty;
  /** Set for the daily puzzle: its date and when the player first opened it today. */
  daily?: { dateKey: string; startedAt: number };
  onSolved: (result: { seconds: number; score: number; usedHint: boolean }) => void;
  onSkip: () => void;
  onExit: () => void;
}

/** Time between the hint's highlights: first number, then operator, then second number. */
const HINT_STEP_MS = 450;

/** How long the first tile takes to slide onto the second when they merge. */
const MERGE_MS = 220;

/** The move a hint points at, and how many of its three parts are highlighted so far. */
interface Hint {
  a: string;
  op: Op;
  b: string;
  shown: 1 | 2 | 3;
}

interface Snapshot {
  tiles: Tile[];
  steps: Step[];
}

function secondsSince(start: number): number {
  return Math.floor((Date.now() - start) / 1000);
}

function formatDateKey(dateKey: string): string {
  const [, m, d] = dateKey.split('-').map(Number);
  const month = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][m - 1];
  return `${month} ${d}`;
}

export function GameScreen({ difficulty, daily, onSolved, onSkip, onExit }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const [puzzle, setPuzzle] = useState<Puzzle>(() =>
    daily ? dailyPuzzle(daily.dateKey) : generatePuzzle(difficulty),
  );
  const [tiles, setTiles] = useState<Tile[]>(() => puzzle.numbers.map(makeTile));
  const [steps, setSteps] = useState<Step[]>([]);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [op, setOp] = useState<Op | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  const [hintsLeft, setHintsLeft] = useState(MAX_HINTS);
  const [hintUsed, setHintUsed] = useState(false);
  // The route hints follow: the generator's solution, replaced when the player goes another way.
  const [plan, setPlan] = useState<Step[]>(() => puzzle.solution);
  const hintTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // Where each tile sits in the grid, for the merge animation.
  const tilePositions = useRef(new Map<string, { x: number; y: number }>());
  const [merge, setMerge] = useState<(MergeMotion & { from: string; to: string }) | null>(null);
  const reduceMotion = useRef(false);
  const [startedAt, setStartedAt] = useState(() => daily?.startedAt ?? Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [won, setWon] = useState<{ seconds: number; score: number } | null>(null);
  const { showAdOrProceed } = useInterstitialAd();

  const seconds = Math.floor(((won ? startedAt + won.seconds * 1000 : now) - startedAt) / 1000);

  useEffect(() => {
    if (won) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [won]);

  const closest = useMemo(
    () => tiles.reduce((best, t) => Math.min(best, Math.abs(t.value - puzzle.target)), Infinity),
    [tiles, puzzle.target],
  );

  const stopHintTimers = () => {
    hintTimers.current.forEach(clearTimeout);
    hintTimers.current = [];
  };

  const clearHint = useCallback(() => {
    stopHintTimers();
    setHint(null);
  }, []);

  useEffect(() => stopHintTimers, []);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((on) => (reduceMotion.current = on), () => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => (reduceMotion.current = on));
    return () => sub.remove();
  }, []);

  const newPuzzle = useCallback(() => {
    const p = generatePuzzle(difficulty);
    setPuzzle(p);
    setTiles(p.numbers.map(makeTile));
    setSteps([]);
    setHistory([]);
    setSelected(null);
    setOp(null);
    setMessage(null);
    clearHint();
    setHintsLeft(MAX_HINTS);
    setHintUsed(false);
    setPlan(p.solution);
    setStartedAt(Date.now());
    setNow(Date.now());
    setWon(null);
  }, [difficulty, clearHint]);

  const onTilePress = (tile: Tile) => {
    if (won || merge) return;
    setMessage(null);
    if (!selected || selected === tile.id) {
      feedback('tap');
      setSelected(selected === tile.id ? null : tile.id);
      setOp(null);
      return;
    }
    if (!op) {
      feedback('tap');
      setSelected(tile.id);
      return;
    }
    const first = tiles.find((t) => t.id === selected)!;
    const result = apply(first.value, op, tile.value);
    if (result === null) {
      feedback('error');
      setMessage(op === '−' ? 'Results must stay positive' : 'Division must be exact');
      return;
    }
    const step: Step = { a: first.value, op, b: tile.value, result };
    // Time the solve from the tap, not from the end of the animation.
    const elapsed = secondsSince(startedAt);

    const commit = () => {
      const merged = makeTile(result);
      const nextTiles = tiles.filter((t) => t.id !== first.id).map((t) => (t.id === tile.id ? merged : t));
      setMerge(null);
      setHistory((h) => [...h, { tiles, steps }]);
      setTiles(nextTiles);
      setSteps((s) => [...s, step]);
      setOp(null);
      setSelected(null);
      clearHint();

      if (result !== puzzle.target) {
        feedback('combine');
      } else {
        feedback('win');
        const score = scoreFor(difficulty, elapsed, hintUsed);
        setWon({ seconds: elapsed, score });
        onSolved({ seconds: elapsed, score, usedHint: hintUsed });
      }
    };

    // Slide the first tile onto the second, then swap in the result (which pops in).
    const from = tilePositions.current.get(first.id);
    const to = tilePositions.current.get(tile.id);
    if (reduceMotion.current || !from || !to) {
      commit();
      return;
    }
    const progress = new Animated.Value(0);
    setMerge({ from: first.id, to: tile.id, progress, dx: to.x - from.x, dy: to.y - from.y });
    Animated.timing(progress, {
      toValue: 1,
      duration: MERGE_MS,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(commit);
  };

  const onOpPress = (o: Op) => {
    if (won || merge || !selected) return;
    feedback('op');
    setOp(op === o ? null : o);
  };

  const undo = () => {
    const prev = history[history.length - 1];
    if (!prev || won || merge) return;
    feedback('undo');
    clearHint();
    setTiles(prev.tiles);
    setSteps(prev.steps);
    setHistory((h) => h.slice(0, -1));
    setSelected(null);
    setOp(null);
    setMessage(null);
  };

  const reset = () => {
    if (won || merge || history.length === 0) return;
    feedback('undo');
    clearHint();
    const first = history[0];
    setTiles(first.tiles);
    setSteps([]);
    setHistory([]);
    setSelected(null);
    setOp(null);
    setMessage(null);
  };

  const hintPlaying = hint !== null && hint.shown < 3;

  /** Highlights the next move toward the target: first number, operator, second number. */
  const showNextHint = () => {
    if (won || merge || hintsLeft === 0 || hintPlaying) return;
    const path = solve(
      tiles.map((t) => t.value),
      puzzle.target,
      plan,
    );
    if (!path || path.length === 0) {
      feedback('error');
      setMessage("The target can't be reached from here. Undo a move first.");
      return;
    }
    const step = path[0];
    const first = tiles.find((t) => t.value === step.a)!;
    const second = tiles.find((t) => t.value === step.b && t.id !== first.id)!;

    stopHintTimers();
    setSelected(null);
    setOp(null);
    setMessage(null);
    setPlan(path);
    setHintsLeft((n) => n - 1);
    setHintUsed(true);
    setHint({ a: first.id, op: step.op, b: second.id, shown: 1 });
    feedback(HINT_EVENTS[0]);
    hintTimers.current = ([2, 3] as const).map((shown) =>
      setTimeout(() => {
        setHint((h) => h && { ...h, shown });
        feedback(HINT_EVENTS[shown - 1]);
      }, (shown - 1) * HINT_STEP_MS),
    );
  };

  const skip = () => {
    if (merge) return;
    onSkip();
    newPuzzle();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onExit} hitSlop={12} accessibilityRole="button">
          <Text style={styles.back}>‹ Menu</Text>
        </Pressable>
        <Text style={styles.level}>{daily ? `DAILY · ${formatDateKey(daily.dateKey)}` : difficulty.toUpperCase()}</Text>
        <Text style={styles.timer}>{seconds}s</Text>
      </View>

      <View style={styles.targetBox}>
        <Text style={styles.targetLabel}>TARGET</Text>
        <Text style={styles.target}>{puzzle.target}</Text>
        <Text style={styles.closest}>
          {won ? `Solved in ${won.seconds}s · +${won.score} pts` : closest === 0 ? '' : `Closest: ${closest} away`}
        </Text>
      </View>

      <View style={styles.grid}>
        {tiles.map((t) => (
          <NumberTile
            key={t.id}
            value={t.value}
            selected={selected === t.id}
            isTarget={t.value === puzzle.target}
            hinted={!!hint && (t.id === hint.a || (hint.shown === 3 && t.id === hint.b))}
            onPress={() => onTilePress(t)}
            moving={merge?.from === t.id ? merge : undefined}
            absorbing={merge?.to === t.id ? merge.progress : undefined}
            onLayout={(e) => tilePositions.current.set(t.id, { x: e.nativeEvent.layout.x, y: e.nativeEvent.layout.y })}
          />
        ))}
      </View>

      <View style={styles.ops}>
        {OPS.map((o) => (
          <Pressable
            key={o}
            accessibilityRole="button"
            accessibilityLabel={`Operator ${o}`}
            onPress={() => onOpPress(o)}
            disabled={!selected || !!won}
            style={({ pressed }) => [
              styles.op,
              op === o && styles.opActive,
              (!selected || !!won) && styles.opDisabled,
              // Full strength even while operators are disabled, so the hint stands out.
              !!hint && hint.shown >= 2 && hint.op === o && styles.opHinted,
              pressed && styles.opPressed,
            ]}
          >
            <Text style={styles.opText}>{o}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.message, !message && styles.messageHidden]}>{message ?? ' '}</Text>

      <View style={styles.log}>
        {steps.map((s, i) => (
          <Text key={i} style={styles.logLine}>
            {formatStep(s)}
          </Text>
        ))}
      </View>

      {won ? (
        daily ? (
          <Button label="Back to menu" variant="primary" onPress={onExit} />
        ) : (
          // Every few levels this shows an interstitial first; newPuzzle runs when it closes.
          <Button label="Next puzzle" variant="primary" onPress={() => showAdOrProceed(newPuzzle)} />
        )
      ) : (
        <View style={styles.actions}>
          <Button label="Undo" icon="arrow-undo" onPress={undo} disabled={history.length === 0} style={styles.action} />
          <Button label="Reset" icon="refresh" onPress={reset} disabled={history.length === 0} style={styles.action} />
          <Button
            label={`Hint, ${hintsLeft} left`}
            icon={hint ? 'bulb' : 'bulb-outline'}
            iconColor={hint ? colors.hint : undefined}
            badge={hintsLeft}
            onPress={showNextHint}
            disabled={hintsLeft === 0 || hintPlaying}
            style={styles.action}
          />
          {!daily && <Button label="Skip" icon="play-skip-forward" onPress={skip} style={styles.action} />}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { flex: 1, paddingHorizontal: 20, paddingBottom: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  back: { color: colors.muted, fontSize: 17, fontWeight: '600' },
  level: { color: colors.muted, fontSize: 13, fontWeight: '800', letterSpacing: 2 },
  timer: { color: colors.text, fontSize: 17, fontWeight: '700', minWidth: 48, textAlign: 'right' },
  targetBox: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: 24, paddingVertical: 18 },
  targetLabel: { color: colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 3 },
  target: { color: colors.accentInk, fontSize: 64, fontWeight: '900' },
  closest: { color: colors.muted, fontSize: 13, minHeight: 18 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 14,
    marginTop: 24,
    minHeight: 92 * 2 + 14,
  },
  ops: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 24 },
  op: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.op,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  opActive: { borderColor: colors.accent, backgroundColor: colors.opActive },
  opHinted: { borderColor: colors.hint, opacity: 1 },
  opDisabled: { opacity: 0.4 },
  opPressed: { transform: [{ scale: 0.92 }] },
  opText: { color: colors.opText, fontSize: 30, fontWeight: '800' },
  message: { color: colors.danger, textAlign: 'center', marginTop: 12, fontWeight: '600' },
  messageHidden: { opacity: 0 },
  log: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingVertical: 8, gap: 2 },
  logLine: { color: colors.muted, fontSize: 15, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1, paddingHorizontal: 0 },
}));
