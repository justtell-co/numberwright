import { useEffect, useState } from 'react';
import { Animated, LayoutChangeEvent, Pressable, Text } from 'react-native';
import { makeStyles } from '../theme';

/** Drives a merge: the moving tile slides by (dx, dy) onto the other as `progress` goes 0 → 1. */
export interface MergeMotion {
  progress: Animated.Value;
  dx: number;
  dy: number;
}

interface Props {
  value: number;
  selected: boolean;
  isTarget: boolean;
  /** Outlined (with a small pop) while a hint points at this tile. */
  hinted?: boolean;
  onPress: () => void;
  /** Set on the first tile of a merge: it slides onto the second and shrinks into it. */
  moving?: MergeMotion;
  /** Set on the second tile of a merge: it swells slightly as the first arrives. */
  absorbing?: Animated.Value;
  onLayout?: (e: LayoutChangeEvent) => void;
  /** Width and height in dp; the number scales with it. */
  size?: number;
}

export const TILE_SIZE = 92;

export function NumberTile({
  value,
  selected,
  isTarget,
  hinted,
  onPress,
  moving,
  absorbing,
  onLayout,
  size = TILE_SIZE,
}: Props) {
  const scaleBy = size / TILE_SIZE;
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
    <Animated.View
      onLayout={onLayout}
      style={[
        {
          transform: [
            { translateX: moving ? moving.progress.interpolate({ inputRange: [0, 1], outputRange: [0, moving.dx] }) : 0 },
            { translateY: moving ? moving.progress.interpolate({ inputRange: [0, 1], outputRange: [0, moving.dy] }) : 0 },
            { scale },
            {
              scale: moving
                ? moving.progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7] })
                : absorbing
                  ? absorbing.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] })
                  : 1,
            },
          ],
        },
        // Draw the moving tile above its neighbours.
        moving && { zIndex: 1 },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Number ${value}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.tile,
          size !== TILE_SIZE && { width: size, height: size, borderRadius: 20 * scaleBy },
          selected && styles.selected,
          isTarget && styles.target,
          hinted && styles.hinted,
          pressed && styles.pressed,
        ]}
      >
        <Text
          style={[
            styles.text,
            selected && styles.selectedText,
            { fontSize: (value >= 1000 ? 24 : 32) * scaleBy },
          ]}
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
    width: TILE_SIZE,
    height: TILE_SIZE,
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
  text: { color: colors.text, fontWeight: '800' },
  selectedText: { color: colors.accentText },
}));
