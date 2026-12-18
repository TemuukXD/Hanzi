import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useStudyDeckContext } from '@/context/study-deck-context';
import { HskPill } from '@/components/hsk-pill';
import { NotificationCardRenderer } from '@/components/notification-card-renderer';
import { SwipeCard } from './swipe-card';

export function DeckScreen() {
  const {
    isLoaded,
    selectedLevels,
    deckPreferences,
    counts,
    currentEntry,
    nextEntry,
    canUndo,
    theme,
    snapshotRef,
    snapshotEntry,
    handleSwipe,
    handleUndo,
    resetCurrentLevelsProgress,
  } = useStudyDeckContext();

  if (!isLoaded) {
    return (
      <SafeAreaView style={[styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.textPrimary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <NotificationCardRenderer
        ref={snapshotRef}
        entry={snapshotEntry}
        isDark={theme.isDark}
        theme={theme}
      />

      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>汉字</Text>
        <HskPill
          selectedLevels={selectedLevels}
          includeBeyondHsk={deckPreferences.includeBeyondHsk}
          knownCount={counts.known}
          reviewCount={counts.review}
          theme={theme}
          onPress={() => router.push('/settings')}
        />
      </View>

      <View style={styles.deckStage}>
        {currentEntry ? (
          <View style={styles.stackContainer}>
            {nextEntry ? (
              <View
                pointerEvents="none"
                style={[
                  styles.underCard,
                  {
                    backgroundColor: theme.cardElevated,
                    borderColor: theme.cardBorder,
                  },
                ]}
              />
            ) : null}

            <SwipeCard
              entry={currentEntry}
              theme={theme}
              onSwipe={(direction) => {
                void handleSwipe(direction);
              }}
            />
          </View>
        ) : (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: theme.card,
                borderColor: theme.cardBorder,
              },
            ]}
          >
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              All caught up
            </Text>
            <Text style={[styles.emptyBody, { color: theme.textSecondary }]}>
              You have marked all {counts.total} Hanzi in the selected HSK{' '}
              {selectedLevels.join(', ')} deck as remembered.
            </Text>
            <Pressable
              onPress={() => void resetCurrentLevelsProgress()}
              style={[styles.emptyButton, { backgroundColor: theme.pillActiveBackground }]}
            >
              <Text style={[styles.emptyButtonText, { color: theme.pillActiveText }]}>
                Study Again
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        <Pressable
          disabled={!currentEntry}
          onPress={() => void handleSwipe('left')}
          style={({ pressed }) => [
            styles.actionButton,
            {
              backgroundColor: theme.reviewTint,
              opacity: !currentEntry ? 0.35 : pressed ? 0.75 : 1,
            },
          ]}
        >
          <Text style={[styles.actionText, { color: theme.reviewText }]}>Review</Text>
        </Pressable>

        <Pressable
          disabled={!canUndo}
          onPress={() => void handleUndo()}
          style={({ pressed }) => [
            styles.undoButton,
            {
              backgroundColor: theme.pillBackground,
              opacity: !canUndo ? 0.35 : pressed ? 0.75 : 1,
            },
          ]}
        >
          <Text style={[styles.undoText, { color: theme.textPrimary }]}>Undo</Text>
        </Pressable>

        <Pressable
          disabled={!currentEntry}
          onPress={() => void handleSwipe('right')}
          style={({ pressed }) => [
            styles.actionButton,
            {
              backgroundColor: theme.rememberTint,
              opacity: !currentEntry ? 0.35 : pressed ? 0.75 : 1,
            },
          ]}
        >
          <Text style={[styles.actionText, { color: theme.rememberText }]}>
            Remembered
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  deckStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
  },
  stackContainer: {
    width: '100%',
    maxWidth: 420,
    height: '88%',
    maxHeight: 520,
    position: 'relative',
  },
  underCard: {
    ...StyleSheet.absoluteFill,
    borderRadius: 28,
    borderWidth: 1,
    transform: [{ scale: 0.95 }, { translateY: 14 }],
  },
  emptyCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 28,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
    gap: 14,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
  },
  emptyBody: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: 8,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
  },
  emptyButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 12,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 18,
    alignItems: 'center',
  },
  actionText: {
    fontSize: 15,
    fontWeight: '600',
  },
  undoButton: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 18,
    alignItems: 'center',
  },
  undoText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
