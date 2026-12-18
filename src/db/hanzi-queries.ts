export type HskLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type StudyStatus = 'new' | 'known' | 'review_queue';

export interface HanziEntry {
  id: string;
  hanzi: string;
  traditional: string | null;
  pinyin: string;
  meaning: string;
  hskLevel: HskLevel;
  isSingleChar: boolean;
  frequencyRank: number;
}

export interface DeckFilter {
  levels: readonly number[];
  singleCharOnly: boolean;
  includeBeyondHsk: boolean;
}

export interface DeckCounts {
  total: number;
  known: number;
  review: number;
}

export interface CardProgressRow {
  hanzi_id: string;
  status: StudyStatus;
  last_reviewed_at: number;
  next_notify_at: number | null;
}

export interface ReviewQueueItem {
  entry: HanziEntry;
  lastReviewedAt: number;
  nextNotifyAt: number | null;
}

export interface SqlExecutor {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: (string | number | null)[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, params?: (string | number | null)[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params?: (string | number | null)[]): Promise<T[]>;
}

interface RawEntryRow {
  id: string;
  hanzi: string;
  traditional: string | null;
  pinyin: string;
  meaning: string;
  hsk_level: number;
  is_single_char: number;
  frequency_rank: number;
}

function mapEntryRow(row: RawEntryRow): HanziEntry {
  return {
    id: row.id,
    hanzi: row.hanzi,
    traditional: row.traditional,
    pinyin: row.pinyin,
    meaning: row.meaning,
    hskLevel: row.hsk_level as HskLevel,
    isSingleChar: row.is_single_char === 1,
    frequencyRank: row.frequency_rank,
  };
}

function buildFilterWhere(filter: DeckFilter): {
  clause: string;
  params: (string | number)[];
} {
  const levels = Array.from(
    new Set([
      ...filter.levels.filter((l) => l >= 1 && l <= 7),
      ...(filter.includeBeyondHsk ? [0] : []),
    ])
  );

  if (levels.length === 0) {
    return { clause: '1 = 0', params: [] };
  }

  const placeholders = levels.map(() => '?').join(', ');
  const parts = [`e.hsk_level IN (${placeholders})`];
  const params: (string | number)[] = [...levels];

  if (filter.singleCharOnly) {
    parts.push('e.is_single_char = 1');
  }

  return {
    clause: parts.join(' AND '),
    params,
  };
}

export async function initUserProgressSchema(db: SqlExecutor): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS study_progress (
      hanzi_id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      last_reviewed_at INTEGER NOT NULL,
      next_notify_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_study_progress_status
      ON study_progress (status, next_notify_at);
  `);
}

export async function getDeckBatch(
  db: SqlExecutor,
  filter: DeckFilter,
  limit = 25,
  excludeIds: readonly string[] = []
): Promise<HanziEntry[]> {
  const { clause, params } = buildFilterWhere(filter);
  const excludeClause =
    excludeIds.length > 0
      ? `AND e.id NOT IN (${excludeIds.map(() => '?').join(', ')})`
      : '';

  const rows = await db.getAllAsync<RawEntryRow>(
    `
    SELECT
      e.id, e.hanzi, e.traditional, e.pinyin, e.meaning,
      e.hsk_level, e.is_single_char, e.frequency_rank
    FROM dict.entries e
    LEFT JOIN study_progress p ON p.hanzi_id = e.id
    WHERE ${clause}
      AND COALESCE(p.status, 'new') != 'known'
      ${excludeClause}
    ORDER BY
      CASE WHEN p.status = 'review_queue' THEN 0 ELSE 1 END ASC,
      COALESCE(p.last_reviewed_at, 0) ASC,
      e.frequency_rank ASC
    LIMIT ?
    `,
    [...params, ...excludeIds, limit]
  );

  return rows.map(mapEntryRow);
}

export async function getDeckCounts(
  db: SqlExecutor,
  filter: DeckFilter
): Promise<DeckCounts> {
  const { clause, params } = buildFilterWhere(filter);
  const row = await db.getFirstAsync<{
    total: number;
    known: number | null;
    review: number | null;
  }>(
    `
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN p.status = 'known' THEN 1 ELSE 0 END) as known,
      SUM(CASE WHEN p.status = 'review_queue' THEN 1 ELSE 0 END) as review
    FROM dict.entries e
    LEFT JOIN study_progress p ON p.hanzi_id = e.id
    WHERE ${clause}
    `,
    params
  );

  return {
    total: row?.total ?? 0,
    known: row?.known ?? 0,
    review: row?.review ?? 0,
  };
}

export async function getEntryById(
  db: SqlExecutor,
  hanziId: string
): Promise<HanziEntry | null> {
  const row = await db.getFirstAsync<RawEntryRow>(
    `
    SELECT
      id, hanzi, traditional, pinyin, meaning,
      hsk_level, is_single_char, frequency_rank
    FROM dict.entries
    WHERE id = ?
    LIMIT 1
    `,
    [hanziId]
  );
  return row ? mapEntryRow(row) : null;
}

export async function getCardProgress(
  db: SqlExecutor,
  hanziId: string
): Promise<CardProgressRow | null> {
  return db.getFirstAsync<CardProgressRow>(
    'SELECT hanzi_id, status, last_reviewed_at, next_notify_at FROM study_progress WHERE hanzi_id = ?',
    [hanziId]
  );
}

export async function upsertCardProgress(
  db: SqlExecutor,
  hanziId: string,
  status: StudyStatus,
  lastReviewedAt: number,
  nextNotifyAt: number | null
): Promise<void> {
  await db.runAsync(
    `
    INSERT INTO study_progress (hanzi_id, status, last_reviewed_at, next_notify_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(hanzi_id) DO UPDATE SET
      status = excluded.status,
      last_reviewed_at = excluded.last_reviewed_at,
      next_notify_at = excluded.next_notify_at
    `,
    [hanziId, status, lastReviewedAt, nextNotifyAt]
  );
}

export async function deleteCardProgress(
  db: SqlExecutor,
  hanziId: string
): Promise<void> {
  await db.runAsync('DELETE FROM study_progress WHERE hanzi_id = ?', [hanziId]);
}

export async function getDueReviewEntries(
  db: SqlExecutor,
  filter: DeckFilter,
  limit = 8
): Promise<ReviewQueueItem[]> {
  const { clause, params } = buildFilterWhere(filter);
  const rows = await db.getAllAsync<
    RawEntryRow & { last_reviewed_at: number; next_notify_at: number | null }
  >(
    `
    SELECT
      e.id, e.hanzi, e.traditional, e.pinyin, e.meaning,
      e.hsk_level, e.is_single_char, e.frequency_rank,
      p.last_reviewed_at, p.next_notify_at
    FROM study_progress p
    INNER JOIN dict.entries e ON e.id = p.hanzi_id
    WHERE p.status = 'review_queue' AND ${clause}
    ORDER BY COALESCE(p.next_notify_at, p.last_reviewed_at) ASC
    LIMIT ?
    `,
    [...params, limit]
  );

  return rows.map((row) => ({
    entry: mapEntryRow(row),
    lastReviewedAt: row.last_reviewed_at,
    nextNotifyAt: row.next_notify_at,
  }));
}

export async function resetProgressForFilter(
  db: SqlExecutor,
  filter: DeckFilter
): Promise<void> {
  const { clause, params } = buildFilterWhere(filter);
  await db.runAsync(
    `
    DELETE FROM study_progress
    WHERE hanzi_id IN (
      SELECT e.id FROM dict.entries e WHERE ${clause}
    )
    `,
    params
  );
}
