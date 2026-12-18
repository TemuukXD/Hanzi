import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { cleanCedictMeaning, normalizeNumberedPinyin } from './pinyin-normalize.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const OUTPUT_DB_PATH = path.join(ROOT_DIR, 'assets', 'hanzi.db');

const HSK_URL =
  'https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/main/complete.min.json';
const CEDICT_URL =
  'https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz';

function parseHskLevel(levels) {
  if (!Array.isArray(levels)) return 0;
  let bestNew = 0;
  let bestOld = 0;

  for (const tag of levels) {
    if (typeof tag !== 'string') continue;
    const newMatch = /^(?:new-|n)(\d+)$/.exec(tag);
    if (newMatch) {
      const n = Number(newMatch[1]);
      const mapped = n >= 7 ? 7 : n;
      if (bestNew === 0 || mapped < bestNew) bestNew = mapped;
    }
    const oldMatch = /^(?:old-|o)(\d+)$/.exec(tag);
    if (oldMatch) {
      const n = Number(oldMatch[1]);
      const mapped = n >= 7 ? 7 : n;
      if (bestOld === 0 || mapped < bestOld) bestOld = mapped;
    }
  }

  // Prefer HSK 2.0 (1-6) when present, otherwise HSK 3.0 (1-6, 7 for 7-9)
  return bestOld || bestNew || 0;
}

function isPureCjk(str) {
  return /^[\u4e00-\u9fff]+$/.test(str);
}

async function fetchBufferWithRetry(url, label) {
  if (process.platform === 'win32') {
    console.log(`Downloading ${label} via curl.exe...`);
    return execFileSync(
      'curl.exe',
      ['-fsSL', '--connect-timeout', '15', '--max-time', '90', '--retry', '3', '-A', 'HanziFlashcardsDBBuilder/1.0', url],
      { maxBuffer: 64 * 1024 * 1024 }
    );
  }

  const res = await fetch(url, {
    headers: { 'User-Agent': 'HanziFlashcardsDBBuilder/1.0' },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${label}: ${res.status} ${res.statusText}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function fetchHskEntries() {
  console.log('Downloading HSK dataset from drkameleon/complete-hsk-vocabulary...');
  const buf = await fetchBufferWithRetry(HSK_URL, 'HSK dataset');
  const data = JSON.parse(buf.toString('utf8'));
  console.log(`Downloaded ${data.length} HSK records.`);
  return data;
}

async function fetchCedictLines() {
  console.log('Downloading CC-CEDICT from MDBG...');
  const compressed = await fetchBufferWithRetry(CEDICT_URL, 'CC-CEDICT');
  const text = zlib.gunzipSync(compressed).toString('utf8');
  const lines = text.split(/\r?\n/);
  console.log(`Downloaded ${lines.length} CC-CEDICT lines.`);
  return lines;
}

async function main() {
  const hskRecords = await fetchHskEntries();
  const cedictLines = await fetchCedictLines();

  const entriesMap = new Map();
  let nextRank = 1;

  // 1. Ingest HSK records first so they get top frequency_rank and authoritative HSK levels
  for (const rec of hskRecords) {
    const rawHanzi = rec.simplified ?? rec.s;
    const hanzi = typeof rawHanzi === 'string' ? rawHanzi.trim() : '';
    if (!hanzi || !isPureCjk(hanzi)) continue;

    const hskLevel = parseHskLevel(rec.level ?? rec.l);
    const forms = Array.isArray(rec.forms)
      ? rec.forms
      : Array.isArray(rec.f)
        ? rec.f
        : [];
    const form = forms[0];
    if (!form) continue;

    const rawTrad = form.traditional ?? form.t;
    const traditional =
      typeof rawTrad === 'string' && rawTrad.trim()
        ? rawTrad.trim()
        : hanzi;

    const transcriptions = form.transcriptions ?? form.i ?? {};
    const rawPinyin =
      transcriptions.pinyin ??
      transcriptions.y ??
      (transcriptions.numeric || transcriptions.n
        ? normalizeNumberedPinyin(transcriptions.numeric ?? transcriptions.n)
        : '');
    const pinyin = normalizeNumberedPinyin(rawPinyin).toLowerCase();
    if (!pinyin || /\d/.test(pinyin)) continue;

    const meanings = Array.isArray(form.meanings)
      ? form.meanings
      : Array.isArray(form.m)
        ? form.m
        : [];
    const meaning = cleanCedictMeaning(meanings);
    if (!meaning) continue;

    const key = `${hanzi}::${pinyin}`;
    const existing = entriesMap.get(key);
    const rawFreq = rec.frequency ?? rec.q;
    const recRank =
      typeof rawFreq === 'number' && rawFreq > 0
        ? rawFreq
        : nextRank++;

    if (!existing) {
      entriesMap.set(key, {
        hanzi,
        traditional,
        pinyin,
        meaning,
        hsk_level: hskLevel,
        is_single_char: hanzi.length === 1 ? 1 : 0,
        frequency_rank: hskLevel > 0 ? hskLevel * 10000 + recRank : 100000 + recRank,
      });
    } else if (hskLevel > 0 && (existing.hsk_level === 0 || hskLevel < existing.hsk_level)) {
      existing.hsk_level = hskLevel;
    }
  }

  // 2. Ingest CC-CEDICT, deduplicating by (hanzi, pinyin) and preserving HSK tags
  const cedictRegex = /^(\S+)\s+(\S+)\s+\[([^\]]+)\]\s+\/(.+)\/\s*$/;
  let cedictRank = 200000;

  for (const line of cedictLines) {
    if (!line || line.startsWith('#')) continue;
    const match = cedictRegex.exec(line);
    if (!match) continue;

    const [, traditional, simplified, rawPinyin, rawMeaningBlock] = match;
    if (!isPureCjk(simplified)) continue;

    const pinyin = normalizeNumberedPinyin(rawPinyin).toLowerCase();
    if (!pinyin || /\d/.test(pinyin)) continue;

    const rawMeanings = rawMeaningBlock.split('/');
    const meaning = cleanCedictMeaning(rawMeanings);
    if (!meaning) continue;

    const key = `${simplified}::${pinyin}`;
    if (entriesMap.has(key)) {
      continue;
    }

    entriesMap.set(key, {
      hanzi: simplified,
      traditional: traditional || simplified,
      pinyin,
      meaning,
      hsk_level: 0,
      is_single_char: simplified.length === 1 ? 1 : 0,
      frequency_rank: cedictRank++,
    });
  }

  // 3. Write SQLite database
  fs.mkdirSync(path.dirname(OUTPUT_DB_PATH), { recursive: true });
  if (fs.existsSync(OUTPUT_DB_PATH)) {
    fs.unlinkSync(OUTPUT_DB_PATH);
  }

  const db = new DatabaseSync(OUTPUT_DB_PATH);
  db.exec(`
    PRAGMA journal_mode = OFF;
    PRAGMA synchronous = OFF;
    CREATE TABLE entries (
      id TEXT PRIMARY KEY,
      hanzi TEXT NOT NULL,
      traditional TEXT,
      pinyin TEXT NOT NULL,
      meaning TEXT NOT NULL,
      hsk_level INTEGER NOT NULL,
      is_single_char INTEGER NOT NULL,
      frequency_rank INTEGER NOT NULL
    );
  `);

  const insert = db.prepare(`
    INSERT INTO entries (id, hanzi, traditional, pinyin, meaning, hsk_level, is_single_char, frequency_rank)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN TRANSACTION');
  let index = 1;
  for (const item of entriesMap.values()) {
    const id = `hsk${item.hsk_level}-${index++}`;
    insert.run(
      id,
      item.hanzi,
      item.traditional,
      item.pinyin,
      item.meaning,
      item.hsk_level,
      item.is_single_char,
      item.frequency_rank
    );
  }
  db.exec('COMMIT');

  db.exec(`
    CREATE INDEX idx_entries_deck ON entries (hsk_level, is_single_char, frequency_rank);
    CREATE INDEX idx_entries_single ON entries (is_single_char, hsk_level, frequency_rank);
  `);

  // Print exact row counts per HSK level
  const counts = db
    .prepare(
      'SELECT hsk_level, COUNT(*) as count, SUM(is_single_char) as single_chars FROM entries GROUP BY hsk_level ORDER BY hsk_level'
    )
    .all();
  const total = db.prepare('SELECT COUNT(*) as total FROM entries').get();

  console.log('\nBuilt assets/hanzi.db successfully:');
  for (const row of counts) {
    const label =
      row.hsk_level === 0
        ? 'Beyond HSK (CC-CEDICT)'
        : row.hsk_level === 7
          ? 'HSK 7-9'
          : `HSK ${row.hsk_level}`;
    console.log(`  ${label}: ${row.count} entries (${row.single_chars} single Hanzi)`);
  }
  console.log(`  TOTAL: ${total.total} entries`);
  db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
