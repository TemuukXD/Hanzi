import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  deleteCardProgress,
  getCardProgress,
  getDeckBatch,
  getDeckCounts,
  getDueReviewEntries,
  getEntryById,
  initUserProgressSchema,
  resetProgressForFilter,
  upsertCardProgress,
  type SqlExecutor,
} from './hanzi-queries.ts';

function createNodeSqliteExecutor(db: DatabaseSync): SqlExecutor {
  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params = []) {
      db.prepare(sql).run(...params);
    },
    async getFirstAsync<T>(sql: string, params: (string | number | null)[] = []) {
      const row = db.prepare(sql).get(...params);
      return (row as T | undefined) ?? null;
    },
    async getAllAsync<T>(sql: string, params: (string | number | null)[] = []) {
      return db.prepare(sql).all(...params) as T[];
    },
  };
}

function openTestDb(): { raw: DatabaseSync; exec: SqlExecutor } {
  const dictPath = path.resolve(import.meta.dirname, '../../assets/hanzi.db');
  const raw = new DatabaseSync(':memory:');
  const escaped = dictPath.replace(/'/g, "''");
  raw.exec(`ATTACH DATABASE '${escaped}' AS dict;`);
  return { raw, exec: createNodeSqliteExecutor(raw) };
}

describe('hanzi-queries against assets/hanzi.db', () => {
  it('fetches paginated 25-card batches and respects singleCharOnly + includeBeyondHsk', async () => {
    const { raw, exec } = openTestDb();
    await initUserProgressSchema(exec);

    const batch1 = await getDeckBatch(
      exec,
      { levels: [1], singleCharOnly: true, includeBeyondHsk: false },
      25
    );
    assert.equal(batch1.length, 25);
    assert.ok(batch1.every((e) => e.hskLevel === 1 && e.isSingleChar));

    const batch2 = await getDeckBatch(
      exec,
      { levels: [1], singleCharOnly: true, includeBeyondHsk: false },
      25,
      batch1.map((e) => e.id)
    );
    assert.equal(batch2.length, 25);
    assert.ok(batch2.every((e) => !batch1.some((b) => b.id === e.id)));

    const beyondBatch = await getDeckBatch(
      exec,
      { levels: [], singleCharOnly: false, includeBeyondHsk: true },
      25
    );
    assert.equal(beyondBatch.length, 25);
    assert.ok(beyondBatch.every((e) => e.hskLevel === 0));

    raw.close();
  });

  it('persists known & review_queue states and updates SQL COUNT(*) stats', async () => {
    const { raw, exec } = openTestDb();
    await initUserProgressSchema(exec);

    const filter = { levels: [1], singleCharOnly: false, includeBeyondHsk: false };
    const initialCounts = await getDeckCounts(exec, filter);
    assert.ok(initialCounts.total > 300);
    assert.equal(initialCounts.known, 0);
    assert.equal(initialCounts.review, 0);

    const batch = await getDeckBatch(exec, filter, 5);
    await upsertCardProgress(exec, batch[0].id, 'known', 1000, null);
    await upsertCardProgress(exec, batch[1].id, 'review_queue', 2000, 5000);

    const updatedCounts = await getDeckCounts(exec, filter);
    assert.equal(updatedCounts.known, 1);
    assert.equal(updatedCounts.review, 1);

    // Due review entries returns batch[1]
    const due = await getDueReviewEntries(exec, filter, 8);
    assert.equal(due.length, 1);
    assert.equal(due[0].entry.id, batch[1].id);
    assert.equal(due[0].nextNotifyAt, 5000);

    // Undo / delete restores to new
    await deleteCardProgress(exec, batch[0].id);
    assert.equal(await getCardProgress(exec, batch[0].id), null);

    // Reset clears remaining progress for filter
    await resetProgressForFilter(exec, filter);
    const afterReset = await getDeckCounts(exec, filter);
    assert.equal(afterReset.known, 0);
    assert.equal(afterReset.review, 0);

    // Lookup by ID
    const lookedUp = await getEntryById(exec, batch[0].id);
    assert.equal(lookedUp?.hanzi, batch[0].hanzi);

    raw.close();
  });
});
