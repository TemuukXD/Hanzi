import type { HanziEntry, ReviewQueueItem } from '../db/hanzi-queries.ts';
import type { NotificationSettings } from '../storage/study-storage.ts';

export interface PlannedNotification {
  hanziId: string;
  entry: HanziEntry;
  triggerAtMs: number;
}

export function isWithinQuietHours(date: Date, startHour: number, endHour: number): boolean {
  if (startHour === endHour) return false;
  const hour = date.getHours();
  if (startHour > endHour) {
    return hour >= startHour || hour < endHour;
  }
  return hour >= startHour && hour < endHour;
}

export function advancePastQuietHours(date: Date, startHour: number, endHour: number): Date {
  if (!isWithinQuietHours(date, startHour, endHour)) {
    return new Date(date.getTime());
  }

  const next = new Date(date.getTime());
  const hour = next.getHours();

  if (startHour > endHour && hour >= startHour) {
    next.setDate(next.getDate() + 1);
  }
  next.setHours(endHour, 0, 0, 0);
  return next;
}

export function planReviewNotifications(
  reviewItems: readonly ReviewQueueItem[],
  settings: NotificationSettings,
  nowMs: number,
  maxCount = 8
): PlannedNotification[] {
  if (!settings.enabled || reviewItems.length === 0 || maxCount <= 0) {
    return [];
  }

  const cadenceMs = settings.cadenceHours * 60 * 60 * 1000;
  const sorted = [...reviewItems].sort((a, b) => {
    const aTime = a.nextNotifyAt ?? a.lastReviewedAt;
    const bTime = b.nextNotifyAt ?? b.lastReviewedAt;
    return aTime - bTime;
  });

  const planned: PlannedNotification[] = [];
  let cursorMs = nowMs + cadenceMs;

  for (let i = 0; i < sorted.length && planned.length < maxCount; i += 1) {
    const item = sorted[i];
    const desiredMs = Math.max(nowMs + 60_000, item.nextNotifyAt ?? cursorMs, cursorMs);
    const adjusted = advancePastQuietHours(
      new Date(desiredMs),
      settings.quietHoursStart,
      settings.quietHoursEnd
    );
    const triggerAtMs = adjusted.getTime();

    planned.push({
      hanziId: item.entry.id,
      entry: item.entry,
      triggerAtMs,
    });

    cursorMs = triggerAtMs + cadenceMs;
  }

  return planned;
}
