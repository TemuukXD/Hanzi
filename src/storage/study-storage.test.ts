import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createStudyStorage,
  DEFAULT_APPEARANCE,
  DEFAULT_DECK_PREFERENCES,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_SELECTED_LEVELS,
  type StorageAdapter,
} from './study-storage.ts';

function createMemoryAdapter(): StorageAdapter {
  const store = new Map<string, string>();
  return {
    async getItem(key) {
      return store.get(key) ?? null;
    },
    async setItem(key, value) {
      store.set(key, value);
    },
  };
}

describe('study-storage', () => {
  it('returns sensible defaults when storage is empty', async () => {
    const storage = createStudyStorage(createMemoryAdapter());
    const state = await storage.loadSettings();

    assert.deepEqual(state.selectedLevels, DEFAULT_SELECTED_LEVELS);
    assert.deepEqual(state.deckPreferences, DEFAULT_DECK_PREFERENCES);
    assert.deepEqual(state.notificationSettings, DEFAULT_NOTIFICATION_SETTINGS);
    assert.deepEqual(state.appearance, DEFAULT_APPEARANCE);
  });

  it('persists and reloads HSK levels, deck preferences, notification settings, and appearance', async () => {
    const adapter = createMemoryAdapter();
    const storage = createStudyStorage(adapter);

    await storage.saveSelectedLevels([7, 3, 1]);
    await storage.saveDeckPreferences({ singleCharOnly: true, includeBeyondHsk: true });
    await storage.saveNotificationSettings({
      enabled: false,
      cadenceHours: 4,
      quietHoursStart: 23,
      quietHoursEnd: 7,
    });
    await storage.saveAppearance({ themeId: 'jade', colorMode: 'dark' });

    const reloaded = await storage.loadSettings();
    assert.deepEqual(reloaded.selectedLevels, [1, 3, 7]);
    assert.deepEqual(reloaded.deckPreferences, {
      singleCharOnly: true,
      includeBeyondHsk: true,
    });
    assert.deepEqual(reloaded.notificationSettings, {
      enabled: false,
      cadenceHours: 4,
      quietHoursStart: 23,
      quietHoursEnd: 7,
    });
    assert.deepEqual(reloaded.appearance, { themeId: 'jade', colorMode: 'dark' });
  });

  it('recovers gracefully from corrupted JSON', async () => {
    const adapter = createMemoryAdapter();
    await adapter.setItem('hanzi.selectedLevels.v1', 'not-an-array');
    await adapter.setItem('hanzi.deckPreferences.v1', '{broken');
    const storage = createStudyStorage(adapter);

    const state = await storage.loadSettings();
    assert.deepEqual(state.selectedLevels, DEFAULT_SELECTED_LEVELS);
    assert.deepEqual(state.deckPreferences, DEFAULT_DECK_PREFERENCES);
  });
});
