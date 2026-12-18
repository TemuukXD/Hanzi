import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { HskLevel } from '@/db/hanzi-queries';
import type { AppTheme } from '@/theme';

interface HskPillProps {
  selectedLevels: readonly HskLevel[];
  includeBeyondHsk: boolean;
  knownCount: number;
  reviewCount: number;
  theme: AppTheme;
  onPress: () => void;
}

export function HskPill({
  selectedLevels,
  includeBeyondHsk,
  knownCount,
  reviewCount,
  theme,
  onPress,
}: HskPillProps) {
  const formattedLevels = selectedLevels.map((l) => (l === 7 ? '7–9' : String(l)));
  const parts: string[] = [];
  if (formattedLevels.length > 0) {
    parts.push(`HSK ${formattedLevels.join('·')}`);
  }
  if (includeBeyondHsk) {
    parts.push('Dict');
  }
  const levelLabel = parts.join(' + ') || 'HSK 1';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: theme.pillBackground,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Filter HSK levels, currently ${levelLabel}`}
    >
      <Text style={[styles.levelText, { color: theme.textPrimary }]}>{levelLabel}</Text>
      <View style={[styles.dot, { backgroundColor: theme.textMuted }]} />
      <Text style={[styles.countText, { color: theme.textSecondary }]}>
        {knownCount} Known · {reviewCount} Review
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    gap: 8,
  },
  levelText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  countText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
