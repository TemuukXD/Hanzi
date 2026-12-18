import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ReviewQueueItem } from '../db/hanzi-queries.ts';
import {
  advancePastQuietHours,
  isWithinQuietHours,
  planReviewNotifications,
} from './scheduler-logic.ts';

const SAMPLE_ITEMS: ReviewQueueItem[] = [
  {
    entry: {
      id: 'hsk1-1',
      hanzi: '爱',
      traditional: '愛',
      pinyin: 'ài',
      meaning: 'to love',
      hskLevel: 1,
      isSingleChar: true,
      frequencyRank: 10001,
    },
    lastReviewedAt: 1000,
    nextNotifyAt: null,
  },
  {
    entry: {
      id: 'hsk1-2',
      hanzi: '茶',
      traditional: '茶',
      pinyin: 'chá',
      meaning: 'tea',
      hskLevel: 1,
      isSingleChar: true,
      frequencyRank: 10002,
    },
    lastReviewedAt: 2000,
    nextNotifyAt: null,
  },
];

describe('scheduler-logic', () => {
  it('detects overnight and same-day quiet hours accurately', () => {
    const lateNight = new Date(2026, 11, 18, 23, 30, 0);
    const earlyMorning = new Date(2026, 11, 19, 6, 15, 0);
    const midday = new Date(2026, 11, 19, 12, 0, 0);

    assert.equal(isWithinQuietHours(lateNight, 22, 8), true);
    assert.equal(isWithinQuietHours(earlyMorning, 22, 8), true);
    assert.equal(isWithinQuietHours(midday, 22, 8), false);

    assert.equal(isWithinQuietHours(midday, 12, 14), true);
    assert.equal(isWithinQuietHours(lateNight, 12, 14), false);
  });

  it('advances overnight quiet hour timestamps to quietHoursEnd', () => {
    const lateNight = new Date(2026, 11, 18, 23, 15, 0);
    const shifted = advancePastQuietHours(lateNight, 22, 8);
    assert.equal(shifted.getFullYear(), 2026);
    assert.equal(shifted.getMonth(), 11);
    assert.equal(shifted.getDate(), 19);
    assert.equal(shifted.getHours(), 8);
    assert.equal(shifted.getMinutes(), 0);
  });

  it('returns empty plan when notifications are disabled', () => {
    const plan = planReviewNotifications(
      SAMPLE_ITEMS,
      { enabled: false, cadenceHours: 2, quietHoursStart: 22, quietHoursEnd: 8 },
      Date.now()
    );
    assert.deepEqual(plan, []);
  });

  it('spaces due review cards by cadenceHours and respects quiet hours', () => {
    const now = new Date(2026, 11, 18, 21, 0, 0).getTime();
    const plan = planReviewNotifications(
      SAMPLE_ITEMS,
      { enabled: true, cadenceHours: 2, quietHoursStart: 22, quietHoursEnd: 8 },
      now
    );

    assert.equal(plan.length, 2);
    assert.equal(plan[0].hanziId, 'hsk1-1');
    assert.equal(new Date(plan[0].triggerAtMs).getHours(), 8);
    assert.equal(new Date(plan[1].triggerAtMs).getHours(), 10);
  });
});
