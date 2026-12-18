# Pleco-Scale SQLite Dataset Upgrade Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the 120-entry JSON dataset with a pre-built Pleco-scale SQLite database (`assets/hanzi.db`) merging `drkameleon/complete-hsk-vocabulary` and CC-CEDICT (`cedict_ts.u8`), queried in 25-card paginated batches via `expo-sqlite` with separate user progress persistence.

**Architecture:**
1. `scripts/build-hanzi-db.mjs` + `scripts/pinyin-normalize.ts`: Downloads HSK (1–6 + 7–9) JSON and CC-CEDICT gzip, normalizes numbered pinyin (`zhong1 guo2`, `lv3`, `nv3`, `r5`) to Unicode tone-marked pinyin, cleans classifier clutter, deduplicates by `(hanzi, pinyin)` preserving HSK tags and frequency rank, and writes `assets/hanzi.db` with index `idx_entries_deck ON entries(hsk_level, is_single_char, frequency_rank)`.
2. `src/db/hanzi-db.ts` + `src/db/hanzi-queries.ts`: Opens `assets/hanzi.db` via `expo-sqlite` (`importDatabaseFromAssetAsync` / `openDatabaseAsync`) as read-only dictionary, and opens a separate `user_progress.db` (`study_progress` table: `hanzi_id`, `status`, `last_reviewed_at`, `next_notify_at`) so dictionary updates never wipe user progress. Queries paginated batches (`LIMIT 25 OFFSET ?` / keyset excluding `known`), fast `COUNT(*)` totals, and single-card lookups.
3. `src/hooks/use-study-deck.ts`: Keeps only a small in-memory window (25 cards, prefetching when 5 remain), supports `singleCharOnly` and `includeBeyondHsk` filters, and updates `user_progress.db` + notifications.
4. `src/screens/settings/index.tsx` & `src/components/hsk-pill.tsx`: Adds **Single Hanzi Only** vs **Words + Hanzi** toggle and **Beyond HSK (Full Dictionary)** (`hsk_level = 0`) toggle, plus `HSK 7–9` (`hsk_level = 7`) option.

## Global Constraints
- Keep existing UI, swipe deck, and iOS/Android notification design intact.
- Never load the full `entries` table into React state.
- User progress lives in a separate SQLite database (`user_progress.db`) from the read-only bundled dictionary (`hanzi.db`).

---

### Task 1: Pinyin Normalizer & Build Script
- Create `scripts/pinyin-normalize.ts` + `scripts/pinyin-normalize.test.ts` (verify `lv3` -> `lǚ`, `nv3` -> `nǚ`, `zhong1` -> `zhōng`, `ma5` -> `ma`, `u:4` -> `ǜ`).
- Create `scripts/build-hanzi-db.mjs` using `node:sqlite`, `zlib`, and `fetch` to build `assets/hanzi.db`.
- Run `node scripts/build-hanzi-db.mjs` and record exact row counts per `hsk_level` and total entries.

### Task 2: `expo-sqlite` Database Layer & Queries
- Install `expo-sqlite` and `expo-asset` via `@expo/agent-cli install`.
- Configure `app.json` (`expo-sqlite` plugin if needed, `assetBundlePatterns`).
- Create `src/db/hanzi-queries.ts` (pure SQL builder & query runner testable against `node:sqlite` in unit tests!) and `src/db/sqlite-client.ts` (Expo SQLite initialization copying `assets/hanzi.db` + opening `user_progress.db` and `ATTACH`ing `hanzi.db` or querying across both).
- Write `src/db/hanzi-queries.test.ts` using `node:sqlite` against the real `assets/hanzi.db` + temp `user_progress.db` to verify:
  - Paginated batch fetching (25 cards, prefetch when 5 remain)
  - `singleCharOnly` filter & `includeBeyondHsk` (`hsk_level = 0`)
  - `COUNT(*)` progress stats (`known`, `review_queue`, `total`)
  - Swipe state persistence (`known`, `review_queue`) & undo

### Task 3: Hook & Minimal UI Integration
- Update `src/storage/study-storage.ts` to persist `singleCharOnly` and `includeBeyondHsk` in settings.
- Update `src/hooks/use-study-deck.ts` to use paginated SQLite batches (25 cards, prefetch at <= 5 remaining) + SQL `COUNT(*)` stats + SQLite notification review queue queries.
- Update `src/screens/settings/index.tsx` and `src/components/hsk-pill.tsx` with the **Single Hanzi only** toggle and **Beyond HSK (Full Dictionary)** bucket.

### Task 4: Verification
- Run `npx tsc --noEmit` (0 errors).
- Run all unit tests (`node --test ...`) including `pinyin-normalize.test.ts` and `hanzi-queries.test.ts`.
- Report exact row counts in `assets/hanzi.db`.
