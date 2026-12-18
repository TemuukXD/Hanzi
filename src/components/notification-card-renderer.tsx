import React, { forwardRef, type ComponentRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { HanziEntry } from '@/db/hanzi-queries';
import { CJK_FONT_FAMILY, DARK_THEME, LIGHT_THEME, type AppTheme } from '@/theme';

interface NotificationCardRendererProps {
  entry: HanziEntry | null;
  isDark?: boolean;
  theme?: AppTheme;
}

/**
 * Offscreen two-column flashcard rendered to PNG for rich iOS notifications:
 * Left: very large, bold Hanzi character.
 * Right: tone-marked Pinyin stacked above concise English meaning.
 */
export const NotificationCardRenderer = forwardRef<
  ComponentRef<typeof View>,
  NotificationCardRendererProps
>(
  function NotificationCardRenderer({ entry, isDark = false, theme: customTheme }, ref) {
    const theme = customTheme ?? (isDark ? DARK_THEME : LIGHT_THEME);
    const display: HanziEntry = entry ?? {
      id: 'placeholder',
      hanzi: '字',
      traditional: '字',
      pinyin: 'zì',
      meaning: 'character',
      hskLevel: 1,
      isSingleChar: true,
      frequencyRank: 1,
    };
    const badgeLabel =
      display.hskLevel === 0
        ? 'Dictionary'
        : display.hskLevel === 7
          ? 'HSK 7–9'
          : `HSK ${display.hskLevel}`;

    return (
      <View pointerEvents="none" style={styles.offscreenHost} aria-hidden>
        <View
          ref={ref}
          collapsable={false}
          style={[
            styles.canvas,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
            },
          ]}
        >
          <View style={styles.leftColumn}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.hanzi, { color: theme.textPrimary }]}
            >
              {display.hanzi}
            </Text>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.divider }]} />

          <View style={styles.rightColumn}>
            <Text style={[styles.badge, { color: theme.textMuted }]}>
              {badgeLabel}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.pinyin, { color: theme.textPrimary }]}
            >
              {display.pinyin}
            </Text>
            <Text
              numberOfLines={3}
              style={[styles.meaning, { color: theme.textSecondary }]}
            >
              {display.meaning}
            </Text>
          </View>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  offscreenHost: {
    position: 'absolute',
    left: -2000,
    top: -2000,
    opacity: 0.01,
  },
  canvas: {
    width: 600,
    height: 300,
    borderRadius: 28,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 36,
    paddingVertical: 28,
  },
  leftColumn: {
    width: 210,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hanzi: {
    fontFamily: CJK_FONT_FAMILY,
    fontSize: 136,
    fontWeight: '700',
    lineHeight: 152,
    textAlign: 'center',
  },
  divider: {
    width: 1,
    height: 190,
    marginHorizontal: 28,
  },
  rightColumn: {
    flex: 1,
    justifyContent: 'center',
    gap: 8,
  },
  badge: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  pinyin: {
    fontSize: 42,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  meaning: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '400',
  },
});
