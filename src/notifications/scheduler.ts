import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { HanziEntry, ReviewQueueItem } from '@/db/hanzi-queries';
import type { NotificationSettings } from '@/storage/study-storage';
import { planReviewNotifications } from './scheduler-logic';

export const REVIEW_CHANNEL_ID = 'hanzi-review';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function configureNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(REVIEW_CHANNEL_ID, {
      name: 'Hanzi Review',
      importance: Notifications.AndroidImportance.HIGH,
    });
  } catch {
    // Expo Go on some Android builds throws inside ExpoNotificationChannelManager;
    // local notifications still work using the default system channel.
  }
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  await configureNotificationChannel();
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;

  const requested = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowSound: true,
      allowBadge: false,
    },
  });
  return requested.granted;
}

function formatHskBadge(level: number): string {
  if (level === 0) return 'Dict';
  if (level === 7) return 'HSK 7–9';
  return `HSK ${level}`;
}

function buildNotificationContent(
  entry: HanziEntry,
  imageUri?: string | null
): Notifications.NotificationContentInput {
  const base: Notifications.NotificationContentInput = {
    title: `${entry.hanzi}  ·  ${entry.pinyin}`,
    body: `${entry.meaning} (${formatHskBadge(entry.hskLevel)})`,
    sound: 'default',
    data: { hanziId: entry.id },
  };

  if (Platform.OS === 'ios' && imageUri) {
    base.attachments = [
      {
        identifier: `hanzi-${entry.id}`,
        url: imageUri,
        type: 'public.png',
      },
    ];
  }

  return base;
}

export async function syncReviewNotifications(
  reviewItems: readonly ReviewQueueItem[],
  settings: NotificationSettings,
  imageUriLookup: (hanziId: string) => string | null
): Promise<number> {
  await Notifications.cancelAllScheduledNotificationsAsync();

  if (!settings.enabled || reviewItems.length === 0) {
    return 0;
  }

  const granted = await ensureNotificationPermissions();
  if (!granted) return 0;

  const planned = planReviewNotifications(reviewItems, settings, Date.now());
  for (const item of planned) {
    const imageUri = imageUriLookup(item.hanziId);
    await Notifications.scheduleNotificationAsync({
      content: buildNotificationContent(item.entry, imageUri),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(item.triggerAtMs),
        channelId: REVIEW_CHANNEL_ID,
      },
    });
  }

  return planned.length;
}

export async function scheduleTestNotification(
  entry: HanziEntry,
  imageUri?: string | null
): Promise<boolean> {
  const granted = await ensureNotificationPermissions();
  if (!granted) return false;

  await Notifications.scheduleNotificationAsync({
    content: buildNotificationContent(entry, imageUri),
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 3,
      channelId: REVIEW_CHANNEL_ID,
    },
  });
  return true;
}
