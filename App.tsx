import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { initializeAds } from './src/ads/adInitialization';
import {
  DEFAULT_FEEDBACK,
  FeedbackSettings,
  loadFeedbackSettings,
  saveFeedbackSettings,
} from './src/feedback';
import { DAILY_DIFFICULTY, Difficulty, localDateKey, Move } from './src/game/engine';
import {
  EMPTY_STATS,
  loadStats,
  recordDailyFailed,
  recordDailyOpen,
  recordDailyProgress,
  recordDailySolve,
  recordPracticeSolve,
  recordSkip,
  saveStats,
  Stats,
} from './src/game/stats';
import { CONTENT_MAX_WIDTH, useLayout } from './src/layout';
import { GameScreen } from './src/screens/GameScreen';
import { HelpScreen } from './src/screens/HelpScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import {
  loadThemePreference,
  paletteFor,
  saveThemePreference,
  ThemePreference,
  ThemeProvider,
} from './src/theme';

interface Game {
  difficulty: Difficulty;
  daily?: { dateKey: string; startedAt: number; moves: Move[]; undosUsed: number };
}

export default function App() {
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [game, setGame] = useState<Game | null>(null);
  /** Which menu screen is showing when no game is open. */
  const [menuScreen, setMenuScreen] = useState<'home' | 'settings' | 'help'>('home');
  const [today, setToday] = useState(() => localDateKey(new Date()));
  const [feedbackSettings, setFeedbackSettings] = useState<FeedbackSettings>(DEFAULT_FEEDBACK);
  const [themePreference, setThemePreference] = useState<ThemePreference>('system');
  const deviceScheme = useColorScheme();
  const palette = paletteFor(themePreference, deviceScheme);
  const { isPhone } = useLayout();

  useEffect(() => {
    loadStats().then(setStats);
    loadFeedbackSettings().then(setFeedbackSettings);
    loadThemePreference().then(setThemePreference);
    // Ad consent + SDK setup. Never throws or blocks the UI; the game screen awaits it before loading ads.
    initializeAds();
  }, []);

  // Match the native root view to the theme so no other color shows behind the app
  // (for example while the keyboard animates or the screen rotates).
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palette.bg).catch(() => {});
  }, [palette.bg]);

  // Phones stay portrait; tablets and unfolded foldables can rotate. There is no orientation in
  // app.config.ts: Android 16 ignores a manifest lock on large screens, and Play flags it.
  useEffect(() => {
    const { PORTRAIT_UP, DEFAULT } = ScreenOrientation.OrientationLock;
    ScreenOrientation.lockAsync(isPhone ? PORTRAIT_UP : DEFAULT).catch(() => {});
  }, [isPhone]);

  const changeTheme = useCallback((next: ThemePreference) => {
    setThemePreference(next);
    saveThemePreference(next);
  }, []);

  // Keep "today" current so a new daily puzzle appears after midnight.
  useEffect(() => {
    const t = setInterval(() => setToday(localDateKey(new Date())), 30_000);
    return () => clearInterval(t);
  }, []);

  // Android's back button returns from Settings or Help to the menu instead of closing the app.
  useEffect(() => {
    if (menuScreen === 'home') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setMenuScreen('home');
      return true;
    });
    return () => sub.remove();
  }, [menuScreen]);

  const changeFeedback = useCallback((next: FeedbackSettings) => {
    setFeedbackSettings(next);
    saveFeedbackSettings(next);
  }, []);

  const updateStats = useCallback((fn: (s: Stats) => Stats) => {
    setStats((prev) => {
      const next = fn(prev);
      saveStats(next);
      return next;
    });
  }, []);

  const startPractice = useCallback((difficulty: Difficulty) => setGame({ difficulty }), []);

  const startDaily = useCallback(() => {
    const dateKey = localDateKey(new Date());
    setToday(dateKey);
    // The timer and the board carry on from the first time today's puzzle was opened, so leaving
    // and coming back resets neither.
    const opened = recordDailyOpen(stats, dateKey, Date.now());
    if (opened !== stats) updateStats((s) => recordDailyOpen(s, dateKey, opened.daily.startedAt!));
    const { startedAt, moves, undosUsed } = opened.daily;
    setGame({ difficulty: DAILY_DIFFICULTY, daily: { dateKey, startedAt: startedAt!, moves, undosUsed } });
  }, [stats, updateStats]);

  const onDailyProgress = useCallback(
    (moves: Move[], undosUsed: number) => {
      const dateKey = game?.daily?.dateKey;
      if (dateKey) updateStats((s) => recordDailyProgress(s, dateKey, moves, undosUsed));
    },
    [game, updateStats],
  );

  const onDailyFailed = useCallback(() => {
    const dateKey = game?.daily?.dateKey;
    if (dateKey) updateStats((s) => recordDailyFailed(s, dateKey));
  }, [game, updateStats]);

  const onSolved = useCallback(
    ({ seconds, score, usedHint }: { seconds: number; score: number; usedHint: boolean }) => {
      if (!game) return;
      const { difficulty, daily } = game;
      const result = { seconds, score, usedHint };
      if (daily) {
        updateStats((s) => recordDailySolve(s, daily.dateKey, result));
      } else {
        updateStats((s) => recordPracticeSolve(s, difficulty, result));
      }
    },
    [game, updateStats],
  );

  const onSkip = useCallback(() => updateStats(recordSkip), [updateStats]);

  const exitGame = useCallback(() => {
    setToday(localDateKey(new Date()));
    setGame(null);
  }, []);

  return (
    <ThemeProvider value={palette}>
      <SafeAreaProvider>
        <SafeAreaView style={[styles.root, { backgroundColor: palette.bg }]}>
          <StatusBar style={palette.scheme === 'dark' ? 'light' : 'dark'} />
          <View style={styles.column}>
            {game ? (
              <GameScreen
                key={game.daily ? `daily-${game.daily.dateKey}` : game.difficulty}
                difficulty={game.difficulty}
                daily={game.daily}
                onSolved={onSolved}
                onDailyProgress={onDailyProgress}
                onDailyFailed={onDailyFailed}
                onSkip={onSkip}
                onExit={exitGame}
              />
            ) : menuScreen === 'settings' ? (
              <SettingsScreen
                feedbackSettings={feedbackSettings}
                onChangeFeedback={changeFeedback}
                themePreference={themePreference}
                onChangeTheme={changeTheme}
                onBack={() => setMenuScreen('home')}
              />
            ) : menuScreen === 'help' ? (
              <HelpScreen onBack={() => setMenuScreen('home')} />
            ) : (
              <HomeScreen
                stats={stats}
                today={today}
                onStart={startPractice}
                onStartDaily={startDaily}
                onOpenSettings={() => setMenuScreen('settings')}
                onOpenHelp={() => setMenuScreen('help')}
              />
            )}
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // A centred column, so tablets show a large-phone layout instead of stretching it.
  column: { flex: 1, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
});
