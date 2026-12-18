import React, { useEffect, useState } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeOut,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import type { HanziEntry } from '@/db/hanzi-queries';
import { CJK_FONT_FAMILY, type AppTheme } from '@/theme';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SWIPE_THRESHOLD = 110;
const FLY_OUT_X = SCREEN_WIDTH * 1.25;

interface SwipeCardProps {
  entry: HanziEntry;
  theme: AppTheme;
  onSwipe: (direction: 'right' | 'left') => void;
}

export function SwipeCard({ entry, theme, onSwipe }: SwipeCardProps) {
  const [revealed, setRevealed] = useState(false);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const crossedThreshold = useSharedValue(false);

  useEffect(() => {
    setRevealed(false);
    translateX.value = 0;
    translateY.value = 0;
    crossedThreshold.value = false;
  }, [entry.id, translateX, translateY, crossedThreshold]);

  const triggerThresholdHaptic = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const triggerRevealHaptic = () => {
    void Haptics.selectionAsync();
    setRevealed((prev) => !prev);
  };

  const completeSwipe = (direction: 'right' | 'left') => {
    void Haptics.impactAsync(
      direction === 'right'
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light
    );
    onSwipe(direction);
  };

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      translateX.value = event.translationX;
      translateY.value = event.translationY * 0.25;

      const isPast = Math.abs(event.translationX) >= SWIPE_THRESHOLD;
      if (isPast && !crossedThreshold.value) {
        crossedThreshold.value = true;
        runOnJS(triggerThresholdHaptic)();
      } else if (!isPast && crossedThreshold.value) {
        crossedThreshold.value = false;
      }
    })
    .onEnd((event) => {
      if (event.translationX >= SWIPE_THRESHOLD) {
        translateX.value = withTiming(FLY_OUT_X, { duration: 220 }, (finished) => {
          if (finished) runOnJS(completeSwipe)('right');
        });
      } else if (event.translationX <= -SWIPE_THRESHOLD) {
        translateX.value = withTiming(-FLY_OUT_X, { duration: 220 }, (finished) => {
          if (finished) runOnJS(completeSwipe)('left');
        });
      } else {
        translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
        translateY.value = withSpring(0, { damping: 18, stiffness: 220 });
      }
    });

  const tapGesture = Gesture.Tap().onEnd(() => {
    runOnJS(triggerRevealHaptic)();
  });

  const composedGesture = Gesture.Exclusive(panGesture, tapGesture);

  const cardAnimatedStyle = useAnimatedStyle(() => {
    const rotateDeg = interpolate(
      translateX.value,
      [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
      [-10, 0, 10]
    );
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotate: `${rotateDeg}deg` },
      ],
    };
  });

  const rememberOverlayStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [16, SWIPE_THRESHOLD], [0, 1], 'clamp'),
  }));

  const reviewOverlayStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-SWIPE_THRESHOLD, -16], [1, 0], 'clamp'),
  }));

  return (
    <GestureDetector gesture={composedGesture}>
      <Animated.View
        style={[
          styles.card,
          {
            backgroundColor: theme.card,
            borderColor: theme.cardBorder,
          },
          cardAnimatedStyle,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.tintOverlay,
            { backgroundColor: theme.rememberTint },
            rememberOverlayStyle,
          ]}
        >
          <View style={[styles.badgePill, { borderColor: theme.rememberText }]}>
            <Text style={[styles.badgeText, { color: theme.rememberText }]}>
              Remembered
            </Text>
          </View>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.tintOverlay,
            styles.tintOverlayRight,
            { backgroundColor: theme.reviewTint },
            reviewOverlayStyle,
          ]}
        >
          <View style={[styles.badgePill, { borderColor: theme.reviewText }]}>
            <Text style={[styles.badgeText, { color: theme.reviewText }]}>
              Review
            </Text>
          </View>
        </Animated.View>

        <View style={styles.topRow}>
          <Text style={[styles.hskTag, { color: theme.textMuted }]}>
            {entry.hskLevel === 0
              ? 'DICT'
              : entry.hskLevel === 7
                ? 'HSK 7–9'
                : `HSK ${entry.hskLevel}`}
          </Text>
          <Text style={[styles.hintTag, { color: theme.textMuted }]}>
            {revealed ? 'Tap to hide' : 'Tap to reveal'}
          </Text>
        </View>

        <View style={styles.centerContent}>
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={[
              styles.hanzi,
              {
                color: theme.textPrimary,
                fontSize:
                  entry.hanzi.length === 1 ? 108 : entry.hanzi.length === 2 ? 78 : 56,
              },
            ]}
          >
            {entry.hanzi}
          </Text>

          <View style={styles.revealSlot}>
            {revealed ? (
              <Animated.View
                entering={FadeIn.duration(160)}
                exiting={FadeOut.duration(120)}
                style={styles.revealContent}
              >
                <Text style={[styles.pinyin, { color: theme.textPrimary }]}>
                  {entry.pinyin}
                </Text>
                <Text style={[styles.meaning, { color: theme.textSecondary }]}>
                  {entry.meaning}
                </Text>
              </Animated.View>
            ) : (
              <View style={[styles.hiddenRule, { backgroundColor: theme.divider }]} />
            )}
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    height: '100%',
    borderRadius: 28,
    borderWidth: 1,
    padding: 28,
    justifyContent: 'space-between',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4,
  },
  tintOverlay: {
    borderRadius: 28,
    padding: 24,
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
  },
  tintOverlayRight: {
    alignItems: 'flex-end',
  },
  badgePill: {
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hskTag: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
  },
  hintTag: {
    fontSize: 12,
    fontWeight: '500',
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 16,
  },
  hanzi: {
    fontFamily: CJK_FONT_FAMILY,
    fontSize: 108,
    fontWeight: '600',
    lineHeight: 126,
    textAlign: 'center',
  },
  revealSlot: {
    minHeight: 88,
    marginTop: 20,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  revealContent: {
    alignItems: 'center',
    gap: 8,
  },
  pinyin: {
    fontSize: 28,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  meaning: {
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  hiddenRule: {
    width: 36,
    height: 3,
    borderRadius: 1.5,
  },
});
