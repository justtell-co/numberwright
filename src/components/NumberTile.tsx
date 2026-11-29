import { useEffect, useState } from 'react';
import { Animated, Pressable, Text } from 'react-native';
import { makeStyles } from '../theme';

interface Props {
  value: number;
  selected: boolean;
  isTarget: boolean;
  /** Outlined (with a small pop) while a hint points at this tile. */
  hinted?: boolean;
  onPress: () => void;
}

export function NumberTile({ value, selected, isTarget, hinted, onPress }: Props) {
  const styles = useStyles();
  const [scale] = useState(() => new Animated.Value(0.6));

  // Pop in whenever a tile is created (new tiles get new keys).
  useEffect(() => {
    Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: true }).start();
  }, [scale]);

  useEffect(() => {
    if (!hinted) return;
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.1, duration: 120, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
  }, [hinted, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Number ${value}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.tile,
          selected && styles.selected,
          isTarget && styles.target,
          hinted && styles.hinted,
          pressed && styles.pressed,
        ]}
      >
        <Text
          style={[styles.text, selected && styles.selectedText, value >= 1000 && styles.small]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {value}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) => ({
  tile: {
    width: 92,
    height: 92,
    borderRadius: 20,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
    paddingHorizontal: 6,
  },
  selected: { backgroundColor: colors.accent, borderColor: colors.selectedBorder },
  target: { backgroundColor: colors.success, borderColor: colors.targetBorder },
  hinted: { borderColor: colors.hint },
  pressed: { transform: [{ scale: 0.94 }] },
  text: { color: colors.text, fontSize: 32, fontWeight: '800' },
  selectedText: { color: colors.accentText },
  small: { fontSize: 24 },
}));
