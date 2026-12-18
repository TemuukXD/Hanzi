import type { HskLevel } from '../db/hanzi-queries.ts';
import type { ColorMode, ThemeId } from '../theme.ts';

export type NotificationCadenceHours = 1 | 2 | 4;

export interface AppearanceSettings {
  themeId: ThemeId;
  colorMode: ColorMode;
}

export interface NotificationSettings {
  enabled: boolean;
  cadenceHours: NotificationCadenceHours;
  quietHoursStart: number; // 0-23
  quietHoursEnd: number; // 0-23
}

export interface DeckPreferences {
  singleCharOnly: boolean;
  includeBeyondHsk: boolean;
}

export interface StudyPersistedSettings {
  selectedLevels: HskLevel[];
  deckPreferences: DeckPreferences;
  notificationSettings: NotificationSettings;
  appearance: AppearanceSettings;
}

export interface StorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export const STORAGE_KEYS = {
  SELECTED_LEVELS: 'hanzi.selectedLevels.v1',
  DECK_PREFERENCES: 'hanzi.deckPreferences.v1',
  NOTIFICATION_SETTINGS: 'hanzi.notificationSettings.v1',
  APPEARANCE: 'hanzi.appearance.v1',
} as const;

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  themeId: 'paper',
  colorMode: 'system',
};

export const DEFAULT_SELECTED_LEVELS: HskLevel[] = [1];

export const DEFAULT_DECK_PREFERENCES: DeckPreferences = {
  singleCharOnly: false,
  includeBeyondHsk: false,
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  cadenceHours: 2,
  quietHoursStart: 22,
  quietHoursEnd: 8,
};

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeLevels(levels: unknown): HskLevel[] {
  if (!Array.isArray(levels)) return [...DEFAULT_SELECTED_LEVELS];
  const valid = levels.filter(
    (level): level is HskLevel =>
      typeof level === 'number' && Number.isInteger(level) && level >= 1 && level <= 7
  );
  return valid.length > 0 ? Array.from(new Set(valid)).sort((a, b) => a - b) : [];
}

function normalizeDeckPreferences(raw: unknown): DeckPreferences {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DECK_PREFERENCES };
  const obj = raw as Partial<DeckPreferences>;
  return {
    singleCharOnly: Boolean(obj.singleCharOnly),
    includeBeyondHsk: Boolean(obj.includeBeyondHsk),
  };
}

function normalizeNotificationSettings(raw: unknown): NotificationSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_NOTIFICATION_SETTINGS };
  const obj = raw as Partial<NotificationSettings>;
  const cadence =
    obj.cadenceHours === 1 || obj.cadenceHours === 2 || obj.cadenceHours === 4
      ? obj.cadenceHours
      : DEFAULT_NOTIFICATION_SETTINGS.cadenceHours;
  const start =
    typeof obj.quietHoursStart === 'number' && obj.quietHoursStart >= 0 && obj.quietHoursStart <= 23
      ? Math.floor(obj.quietHoursStart)
      : DEFAULT_NOTIFICATION_SETTINGS.quietHoursStart;
  const end =
    typeof obj.quietHoursEnd === 'number' && obj.quietHoursEnd >= 0 && obj.quietHoursEnd <= 23
      ? Math.floor(obj.quietHoursEnd)
      : DEFAULT_NOTIFICATION_SETTINGS.quietHoursEnd;

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_NOTIFICATION_SETTINGS.enabled,
    cadenceHours: cadence,
    quietHoursStart: start,
    quietHoursEnd: end,
  };
}

function normalizeAppearance(raw: unknown): AppearanceSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_APPEARANCE };
  const obj = raw as Partial<AppearanceSettings>;
  const themeId: ThemeId =
    obj.themeId === 'paper' ||
    obj.themeId === 'jade' ||
    obj.themeId === 'indigo' ||
    obj.themeId === 'terracotta'
      ? obj.themeId
      : DEFAULT_APPEARANCE.themeId;
  const colorMode: ColorMode =
    obj.colorMode === 'system' || obj.colorMode === 'light' || obj.colorMode === 'dark'
      ? obj.colorMode
      : DEFAULT_APPEARANCE.colorMode;
  return { themeId, colorMode };
}

export function createStudyStorage(adapter: StorageAdapter) {
  return {
    async loadSettings(): Promise<StudyPersistedSettings> {
      const [rawLevels, rawPrefs, rawSettings, rawAppearance] = await Promise.all([
        adapter.getItem(STORAGE_KEYS.SELECTED_LEVELS),
        adapter.getItem(STORAGE_KEYS.DECK_PREFERENCES),
        adapter.getItem(STORAGE_KEYS.NOTIFICATION_SETTINGS),
        adapter.getItem(STORAGE_KEYS.APPEARANCE),
      ]);

      const parsedLevels = rawLevels
        ? normalizeLevels(safeParseJson<unknown>(rawLevels, DEFAULT_SELECTED_LEVELS))
        : [...DEFAULT_SELECTED_LEVELS];
      const parsedPrefs = normalizeDeckPreferences(
        safeParseJson<unknown>(rawPrefs, DEFAULT_DECK_PREFERENCES)
      );
      const parsedSettings = normalizeNotificationSettings(
        safeParseJson<unknown>(rawSettings, DEFAULT_NOTIFICATION_SETTINGS)
      );
      const parsedAppearance = normalizeAppearance(
        safeParseJson<unknown>(rawAppearance, DEFAULT_APPEARANCE)
      );

      // Ensure at least one source is active if both levels and beyond-HSK are empty
      const safeLevels =
        parsedLevels.length === 0 && !parsedPrefs.includeBeyondHsk
          ? [...DEFAULT_SELECTED_LEVELS]
          : parsedLevels;

      return {
        selectedLevels: safeLevels,
        deckPreferences: parsedPrefs,
        notificationSettings: parsedSettings,
        appearance: parsedAppearance,
      };
    },

    async saveSelectedLevels(levels: HskLevel[]): Promise<void> {
      await adapter.setItem(STORAGE_KEYS.SELECTED_LEVELS, JSON.stringify(normalizeLevels(levels)));
    },

    async saveDeckPreferences(prefs: DeckPreferences): Promise<void> {
      await adapter.setItem(
        STORAGE_KEYS.DECK_PREFERENCES,
        JSON.stringify(normalizeDeckPreferences(prefs))
      );
    },

    async saveNotificationSettings(settings: NotificationSettings): Promise<void> {
      await adapter.setItem(
        STORAGE_KEYS.NOTIFICATION_SETTINGS,
        JSON.stringify(normalizeNotificationSettings(settings))
      );
    },

    async saveAppearance(appearance: AppearanceSettings): Promise<void> {
      await adapter.setItem(
        STORAGE_KEYS.APPEARANCE,
        JSON.stringify(normalizeAppearance(appearance))
      );
    },
  };
}
