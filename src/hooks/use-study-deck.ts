import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme, type View } from 'react-native';
import {
  deleteCardProgress,
  getCardProgress,
  getDeckBatch,
  getDeckCounts,
  getDueReviewEntries,
  getEntryById,
  resetProgressForFilter,
  upsertCardProgress,
  type CardProgressRow,
  type DeckCounts,
  type DeckFilter,
  type HanziEntry,
  type HskLevel,
} from '@/db/hanzi-queries';
import { getHanziDatabase } from '@/db/sqlite-client';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_DECK_PREFERENCES,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_SELECTED_LEVELS,
  type AppearanceSettings,
  type DeckPreferences,
  type NotificationSettings,
} from '@/storage/study-storage';
import { studyStorage } from '@/storage/async-storage-adapter';
import { captureCardSnapshot } from '@/notifications/card-snapshot';
import { syncReviewNotifications } from '@/notifications/scheduler';
import { getTheme } from '@/theme';

const BATCH_SIZE = 25;
const PREFETCH_THRESHOLD = 5;

interface UndoSnapshot {
  entry: HanziEntry;
  previousProgress: CardProgressRow | null;
}

export function useStudyDeck(focusedHanziId?: string) {
  const colorScheme = useColorScheme();

  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedLevels, setSelectedLevels] = useState<HskLevel[]>(DEFAULT_SELECTED_LEVELS);
  const [deckPreferences, setDeckPreferences] = useState<DeckPreferences>(
    DEFAULT_DECK_PREFERENCES
  );
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(
    DEFAULT_NOTIFICATION_SETTINGS
  );
  const [appearance, setAppearance] = useState<AppearanceSettings>(DEFAULT_APPEARANCE);

  const theme = useMemo(
    () => getTheme(colorScheme, appearance.themeId, appearance.colorMode),
    [colorScheme, appearance.themeId, appearance.colorMode]
  );
  const isDark = theme.isDark;
  const [queue, setQueue] = useState<HanziEntry[]>([]);
  const [counts, setCounts] = useState<DeckCounts>({ total: 0, known: 0, review: 0 });
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);
  const [snapshotEntry, setSnapshotEntry] = useState<HanziEntry | null>(null);

  const snapshotRef = useRef<ComponentRef<typeof View> | null>(null);
  const imageCacheRef = useRef<Record<string, string>>({});
  const prefetchingRef = useRef(false);

  const makeFilter = useCallback(
    (levels: HskLevel[], prefs: DeckPreferences): DeckFilter => ({
      levels,
      singleCharOnly: prefs.singleCharOnly,
      includeBeyondHsk: prefs.includeBeyondHsk,
    }),
    []
  );

  const refreshCountsAndNotifications = useCallback(
    async (filter: DeckFilter, settings: NotificationSettings) => {
      const db = await getHanziDatabase();
      const [nextCounts, dueItems] = await Promise.all([
        getDeckCounts(db, filter),
        getDueReviewEntries(db, filter, 8),
      ]);
      setCounts(nextCounts);
      await syncReviewNotifications(
        dueItems,
        settings,
        (id) => imageCacheRef.current[id] ?? null
      );
    },
    []
  );

  const loadInitialDeck = useCallback(
    async (filter: DeckFilter, focusId?: string) => {
      const db = await getHanziDatabase();
      const [batch, nextCounts, focused] = await Promise.all([
        getDeckBatch(db, filter, BATCH_SIZE),
        getDeckCounts(db, filter),
        focusId ? getEntryById(db, focusId) : Promise.resolve(null),
      ]);

      let nextQueue = batch;
      if (focused) {
        nextQueue = [focused, ...batch.filter((e) => e.id !== focused.id)];
      }
      setQueue(nextQueue);
      setCounts(nextCounts);
    },
    []
  );

  // Boot: load preferences + open SQLite + fetch first 25-card batch
  useEffect(() => {
    let active = true;
    (async () => {
      const settings = await studyStorage.loadSettings();
      if (!active) return;
      setSelectedLevels(settings.selectedLevels);
      setDeckPreferences(settings.deckPreferences);
      setNotificationSettings(settings.notificationSettings);
      setAppearance(settings.appearance);

      const filter = makeFilter(settings.selectedLevels, settings.deckPreferences);
      await loadInitialDeck(filter, focusedHanziId);
      if (active) setIsLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Handle notification tap while app is running
  useEffect(() => {
    if (!isLoaded || !focusedHanziId) return;
    (async () => {
      const db = await getHanziDatabase();
      const focused = await getEntryById(db, focusedHanziId);
      if (!focused) return;
      setQueue((prev) => [focused, ...prev.filter((e) => e.id !== focused.id)]);
    })();
  }, [focusedHanziId, isLoaded]);

  // Prefetch next 25 cards when <= 5 remain in the active queue
  const maybePrefetch = useCallback(
    async (currentQueue: HanziEntry[], filter: DeckFilter) => {
      if (prefetchingRef.current || currentQueue.length > PREFETCH_THRESHOLD) return;
      prefetchingRef.current = true;
      try {
        const db = await getHanziDatabase();
        const excludeIds = currentQueue.map((e) => e.id);
        const more = await getDeckBatch(db, filter, BATCH_SIZE, excludeIds);
        if (more.length > 0) {
          setQueue((prev) => {
            const seen = new Set(prev.map((e) => e.id));
            const uniqueNew = more.filter((e) => !seen.has(e.id));
            return [...prev, ...uniqueNew];
          });
        }
      } finally {
        prefetchingRef.current = false;
      }
    },
    []
  );

  const captureAndSync = useCallback(
    async (entry: HanziEntry, filter: DeckFilter, settings: NotificationSettings) => {
      setSnapshotEntry(entry);
      await new Promise((resolve) => setTimeout(resolve, 60));
      const uri = await captureCardSnapshot(snapshotRef, entry.id, isDark);
      if (uri) {
        imageCacheRef.current[entry.id] = uri;
      }
      await refreshCountsAndNotifications(filter, settings);
    },
    [isDark, refreshCountsAndNotifications]
  );

  const handleSwipe = useCallback(
    async (direction: 'right' | 'left') => {
      const current = queue[0];
      if (!current) return;

      const filter = makeFilter(selectedLevels, deckPreferences);
      const remaining = queue.slice(1);
      setQueue(remaining);

      const db = await getHanziDatabase();
      const previousProgress = await getCardProgress(db, current.id);
      setUndoStack((prev) => [...prev.slice(-19), { entry: current, previousProgress }]);

      const now = Date.now();
      const cadenceMs = notificationSettings.cadenceHours * 60 * 60 * 1000;

      if (direction === 'right') {
        await upsertCardProgress(db, current.id, 'known', now, null);
        void refreshCountsAndNotifications(filter, notificationSettings);
      } else {
        await upsertCardProgress(db, current.id, 'review_queue', now, now + cadenceMs);
        void captureAndSync(current, filter, notificationSettings);
      }

      void maybePrefetch(remaining, filter);
    },
    [
      captureAndSync,
      deckPreferences,
      makeFilter,
      maybePrefetch,
      notificationSettings,
      queue,
      refreshCountsAndNotifications,
      selectedLevels,
    ]
  );

  const handleUndo = useCallback(async () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;

    setUndoStack((prev) => prev.slice(0, -1));
    setQueue((prev) => [last.entry, ...prev.filter((e) => e.id !== last.entry.id)]);

    const db = await getHanziDatabase();
    if (last.previousProgress) {
      await upsertCardProgress(
        db,
        last.entry.id,
        last.previousProgress.status,
        last.previousProgress.last_reviewed_at,
        last.previousProgress.next_notify_at
      );
    } else {
      await deleteCardProgress(db, last.entry.id);
    }

    const filter = makeFilter(selectedLevels, deckPreferences);
    void refreshCountsAndNotifications(filter, notificationSettings);
  }, [
    deckPreferences,
    makeFilter,
    notificationSettings,
    refreshCountsAndNotifications,
    selectedLevels,
    undoStack,
  ]);

  const updateSelectedLevels = useCallback(
    async (levels: HskLevel[]) => {
      const normalized = levels.length === 0 && !deckPreferences.includeBeyondHsk ? [1 as HskLevel] : levels;
      setSelectedLevels(normalized);
      setUndoStack([]);
      await studyStorage.saveSelectedLevels(normalized);
      const filter = makeFilter(normalized, deckPreferences);
      await loadInitialDeck(filter);
      void refreshCountsAndNotifications(filter, notificationSettings);
    },
    [
      deckPreferences,
      loadInitialDeck,
      makeFilter,
      notificationSettings,
      refreshCountsAndNotifications,
    ]
  );

  const updateDeckPreferences = useCallback(
    async (nextPrefs: DeckPreferences) => {
      const nextLevels =
        selectedLevels.length === 0 && !nextPrefs.includeBeyondHsk
          ? ([1] as HskLevel[])
          : selectedLevels;
      if (nextLevels !== selectedLevels) {
        setSelectedLevels(nextLevels);
        await studyStorage.saveSelectedLevels(nextLevels);
      }
      setDeckPreferences(nextPrefs);
      setUndoStack([]);
      await studyStorage.saveDeckPreferences(nextPrefs);
      const filter = makeFilter(nextLevels, nextPrefs);
      await loadInitialDeck(filter);
      void refreshCountsAndNotifications(filter, notificationSettings);
    },
    [
      loadInitialDeck,
      makeFilter,
      notificationSettings,
      refreshCountsAndNotifications,
      selectedLevels,
    ]
  );

  const updateNotificationSettings = useCallback(
    async (nextSettings: NotificationSettings) => {
      setNotificationSettings(nextSettings);
      await studyStorage.saveNotificationSettings(nextSettings);
      const filter = makeFilter(selectedLevels, deckPreferences);
      void refreshCountsAndNotifications(filter, nextSettings);
    },
    [deckPreferences, makeFilter, refreshCountsAndNotifications, selectedLevels]
  );

  const updateAppearance = useCallback(async (nextAppearance: AppearanceSettings) => {
    setAppearance(nextAppearance);
    await studyStorage.saveAppearance(nextAppearance);
  }, []);

  const resetCurrentLevelsProgress = useCallback(async () => {
    const db = await getHanziDatabase();
    const filter = makeFilter(selectedLevels, deckPreferences);
    await resetProgressForFilter(db, filter);
    setUndoStack([]);
    await loadInitialDeck(filter);
    void refreshCountsAndNotifications(filter, notificationSettings);
  }, [
    deckPreferences,
    loadInitialDeck,
    makeFilter,
    notificationSettings,
    refreshCountsAndNotifications,
    selectedLevels,
  ]);

  return {
    isLoaded,
    selectedLevels,
    deckPreferences,
    counts,
    currentEntry: queue[0],
    nextEntry: queue[1],
    canUndo: undoStack.length > 0,
    notificationSettings,
    appearance,
    theme,
    snapshotRef,
    snapshotEntry: snapshotEntry ?? queue[0] ?? null,
    handleSwipe,
    handleUndo,
    updateSelectedLevels,
    updateDeckPreferences,
    updateNotificationSettings,
    updateAppearance,
    resetCurrentLevelsProgress,
  };
}
