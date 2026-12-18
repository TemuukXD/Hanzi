import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { HanziEntry, HskLevel } from '@/db/hanzi-queries';
import type { NotificationCadenceHours } from '@/storage/study-storage';
import { useStudyDeckContext } from '@/context/study-deck-context';
import { scheduleTestNotification } from '@/notifications/scheduler';
import { THEME_PRESETS, type ColorMode } from '@/theme';

const HSK_OPTIONS: readonly { level: HskLevel; label: string }[] = [
  { level: 1, label: 'HSK 1' },
  { level: 2, label: 'HSK 2' },
  { level: 3, label: 'HSK 3' },
  { level: 4, label: 'HSK 4' },
  { level: 5, label: 'HSK 5' },
  { level: 6, label: 'HSK 6' },
  { level: 7, label: 'HSK 7–9' },
];

const CADENCE_OPTIONS: readonly NotificationCadenceHours[] = [1, 2, 4];

const QUIET_PRESETS = [
  { label: '22:00 – 08:00', start: 22, end: 8 },
  { label: '23:00 – 07:00', start: 23, end: 7 },
  { label: 'Off', start: 0, end: 0 },
] as const;

const FALLBACK_TEST_ENTRY: HanziEntry = {
  id: 'test-1',
  hanzi: '爱',
  traditional: '愛',
  pinyin: 'ài',
  meaning: 'to love; affection',
  hskLevel: 1,
  isSingleChar: true,
  frequencyRank: 1,
};

const COLOR_MODE_OPTIONS: readonly { mode: ColorMode; label: string }[] = [
  { mode: 'system', label: 'Auto' },
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' },
];

export function SettingsScreen() {
  const [testStatus, setTestStatus] = useState<string | null>(null);

  const {
    selectedLevels,
    deckPreferences,
    counts,
    currentEntry,
    notificationSettings,
    appearance,
    theme,
    updateSelectedLevels,
    updateDeckPreferences,
    updateNotificationSettings,
    updateAppearance,
    resetCurrentLevelsProgress,
  } = useStudyDeckContext();

  const toggleLevel = (level: HskLevel) => {
    const exists = selectedLevels.includes(level);
    if (exists && selectedLevels.length === 1 && !deckPreferences.includeBeyondHsk) {
      return;
    }
    const next = exists
      ? selectedLevels.filter((l) => l !== level)
      : [...selectedLevels, level].sort((a, b) => a - b);
    void updateSelectedLevels(next);
  };

  const handleTestNotification = async () => {
    const entry = currentEntry ?? FALLBACK_TEST_ENTRY;
    const ok = await scheduleTestNotification(entry);
    setTestStatus(
      ok
        ? `Scheduled "${entry.hanzi} · ${entry.pinyin}" in 3 seconds.`
        : 'Notification permission was not granted.'
    );
  };

  const handleReset = () => {
    Alert.alert(
      'Reset Progress',
      'Clear remembered and review status for the active deck filters?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => void resetCurrentLevelsProgress(),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Study & Reminders</Text>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={[styles.doneText, { color: theme.textPrimary }]}>Done</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>APPEARANCE</Text>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
          <Text style={[styles.subLabel, { color: theme.textSecondary }]}>Color Theme</Text>
          <View style={styles.themeRow}>
            {THEME_PRESETS.map((preset) => {
              const active = appearance.themeId === preset.id;
              const swatchColor = theme.isDark ? preset.swatchDark : preset.swatchLight;
              return (
                <Pressable
                  key={preset.id}
                  onPress={() => void updateAppearance({ ...appearance, themeId: preset.id })}
                  style={[
                    styles.themeChip,
                    {
                      backgroundColor: active
                        ? theme.pillActiveBackground
                        : theme.pillBackground,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.swatchDot,
                      {
                        backgroundColor: swatchColor,
                        borderColor: theme.cardBorder,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? theme.pillActiveText : theme.textPrimary },
                    ]}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />

          <Text style={[styles.subLabel, { color: theme.textSecondary }]}>Dark Mode</Text>
          <View style={styles.segmentRow}>
            {COLOR_MODE_OPTIONS.map(({ mode, label }) => {
              const active = appearance.colorMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => void updateAppearance({ ...appearance, colorMode: mode })}
                  style={[
                    styles.segmentButton,
                    {
                      backgroundColor: active
                        ? theme.pillActiveBackground
                        : theme.pillBackground,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? theme.pillActiveText : theme.textPrimary },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>HSK LEVELS</Text>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
          <View style={styles.levelGrid}>
            {HSK_OPTIONS.map(({ level, label }) => {
              const active = selectedLevels.includes(level);
              return (
                <Pressable
                  key={level}
                  onPress={() => toggleLevel(level)}
                  style={[
                    styles.levelChip,
                    {
                      backgroundColor: active
                        ? theme.pillActiveBackground
                        : theme.pillBackground,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.levelChipText,
                      { color: active ? theme.pillActiveText : theme.textPrimary },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />

          <View style={styles.settingRow}>
            <View style={styles.settingCopy}>
              <Text style={[styles.settingTitle, { color: theme.textPrimary }]}>
                Single Hanzi Only
              </Text>
              <Text style={[styles.settingSubtitle, { color: theme.textMuted }]}>
                {deckPreferences.singleCharOnly
                  ? 'Showing single characters only'
                  : 'Showing Words + Single Hanzi'}
              </Text>
            </View>
            <Switch
              value={deckPreferences.singleCharOnly}
              onValueChange={(singleCharOnly) =>
                void updateDeckPreferences({ ...deckPreferences, singleCharOnly })
              }
            />
          </View>

          <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />

          <View style={styles.settingRow}>
            <View style={styles.settingCopy}>
              <Text style={[styles.settingTitle, { color: theme.textPrimary }]}>
                Beyond HSK (Full Dictionary)
              </Text>
              <Text style={[styles.settingSubtitle, { color: theme.textMuted }]}>
                Include 110k+ CC-CEDICT entries
              </Text>
            </View>
            <Switch
              value={deckPreferences.includeBeyondHsk}
              onValueChange={(includeBeyondHsk) =>
                void updateDeckPreferences({ ...deckPreferences, includeBeyondHsk })
              }
            />
          </View>

          <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />
          <View style={styles.statsRow}>
            <Text style={[styles.statsText, { color: theme.textSecondary }]}>
              {counts.known.toLocaleString()} Known
            </Text>
            <Text style={[styles.statsText, { color: theme.textSecondary }]}>
              {counts.review.toLocaleString()} In Review Queue
            </Text>
            <Text style={[styles.statsText, { color: theme.textMuted }]}>
              {counts.total.toLocaleString()} Total
            </Text>
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
          REVIEW NOTIFICATIONS
        </Text>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
          <View style={styles.settingRow}>
            <View style={styles.settingCopy}>
              <Text style={[styles.settingTitle, { color: theme.textPrimary }]}>
                Remind Left-Swiped Cards
              </Text>
              <Text style={[styles.settingSubtitle, { color: theme.textMuted }]}>
                Surfaces cards from your Review Queue
              </Text>
            </View>
            <Switch
              value={notificationSettings.enabled}
              onValueChange={(enabled) =>
                void updateNotificationSettings({ ...notificationSettings, enabled })
              }
            />
          </View>

          <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />

          <Text style={[styles.subLabel, { color: theme.textSecondary }]}>Cadence</Text>
          <View style={styles.segmentRow}>
            {CADENCE_OPTIONS.map((hours) => {
              const active = notificationSettings.cadenceHours === hours;
              return (
                <Pressable
                  key={hours}
                  onPress={() =>
                    void updateNotificationSettings({
                      ...notificationSettings,
                      cadenceHours: hours,
                    })
                  }
                  style={[
                    styles.segmentButton,
                    {
                      backgroundColor: active
                        ? theme.pillActiveBackground
                        : theme.pillBackground,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? theme.pillActiveText : theme.textPrimary },
                    ]}
                  >
                    Every {hours}h
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />

          <Text style={[styles.subLabel, { color: theme.textSecondary }]}>Quiet Hours</Text>
          <View style={styles.segmentRow}>
            {QUIET_PRESETS.map((preset) => {
              const active =
                notificationSettings.quietHoursStart === preset.start &&
                notificationSettings.quietHoursEnd === preset.end;
              return (
                <Pressable
                  key={preset.label}
                  onPress={() =>
                    void updateNotificationSettings({
                      ...notificationSettings,
                      quietHoursStart: preset.start,
                      quietHoursEnd: preset.end,
                    })
                  }
                  style={[
                    styles.segmentButton,
                    {
                      backgroundColor: active
                        ? theme.pillActiveBackground
                        : theme.pillBackground,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? theme.pillActiveText : theme.textPrimary },
                    ]}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />

          <Pressable
            onPress={() => void handleTestNotification()}
            style={[styles.secondaryButton, { backgroundColor: theme.pillBackground }]}
          >
            <Text style={[styles.secondaryButtonText, { color: theme.textPrimary }]}>
              Send Test Notification (3s)
            </Text>
          </Pressable>
          {testStatus ? (
            <Text style={[styles.testStatus, { color: theme.textMuted }]}>{testStatus}</Text>
          ) : null}
        </View>

        <Pressable
          onPress={handleReset}
          style={[styles.resetButton, { borderColor: theme.cardBorder }]}
        >
          <Text style={[styles.resetText, { color: theme.reviewText }]}>
            Reset Progress for Active Filters
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  doneText: {
    fontSize: 16,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 20,
    gap: 14,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.8,
    marginTop: 4,
    marginLeft: 4,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  levelGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  levelChip: {
    width: '31%',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  levelChipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowDivider: {
    height: 1,
    width: '100%',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statsText: {
    fontSize: 13,
    fontWeight: '500',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settingCopy: {
    flex: 1,
    gap: 2,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  settingSubtitle: {
    fontSize: 13,
  },
  subLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  swatchDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
  },
  secondaryButton: {
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  testStatus: {
    fontSize: 12,
    textAlign: 'center',
  },
  resetButton: {
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
  },
  resetText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
