# Hanzi Flashcards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an offline-first Expo (TypeScript) Hanzi flashcard app for iOS & Android with HSK 1–6 dataset, 60fps Reanimated swipe deck, and Option A rich local notifications.

**Architecture:** `src/app/` holds Expo Router routes only (`_layout.tsx`, `index.tsx`, `settings.tsx`). Business logic lives in pure TypeScript modules (`src/data/`, `src/storage/`, `src/notifications/`, `src/hooks/`) so state transitions, persistence, and quiet-hours scheduling are unit-tested with Jest/Node without needing an iOS simulator.

**Tech Stack:** Expo SDK (latest via `@expo/agent-cli`), Expo Router, TypeScript, `react-native-reanimated`, `react-native-gesture-handler`, `expo-haptics`, `expo-notifications`, `expo-file-system`, `react-native-view-shot`, `@react-native-async-storage/async-storage`, `jest` / `ts-jest` (or `tsx` / `node --test`).

**Spec:** `docs/superpowers/specs/2026-12-18-hanzi-flashcards-design.md`

## Global Constraints
- Offline-first local storage (`AsyncStorage`), no backend or auth.
- Pinyin must use Unicode tone marks (`mā`, `má`, `mǎ`, `mà`), never tone numbers.
- Support Light and Dark Mode natively.
- Works on iOS (rich `attachments` PNG) and Android (notification channel + clean fallback).

## Review Focus
- Tone-number Pinyin accidentally present in HSK dataset → validate all entries with a regex test.
- Quiet hours wrapping midnight (e.g., 22:00 to 08:00) → unit test both same-day and overnight quiet-hour windows.
- Undo after left-swipe or right-swipe → unit test restoring exact previous `CardProgress` and queue state.
- Notification tap deep-link with unknown or missing `hanziId` → gracefully fall back to current deck head.
- Empty deck / all cards marked `known` → show calm completion state with option to reset or switch HSK levels.

---

### Task 1: Scaffold Expo App & Install Dependencies
**Files:**
- Create: `package.json`, `app.json`, `tsconfig.json`, `src/app/_layout.tsx`
- [ ] **Step 1:** Run `npx --yes @expo/agent-cli@latest new . --template blank-typescript` (or `create-expo-app` if directory is non-empty due to `docs/`).
- [ ] **Step 2:** Install `expo-router`, `react-native-reanimated`, `react-native-gesture-handler`, `expo-haptics`, `expo-notifications`, `expo-file-system`, `react-native-view-shot`, `@react-native-async-storage/async-storage`, `react-native-safe-area-context`, `react-native-screens`, `expo-linking`, `expo-constants` via `npx --yes @expo/agent-cli@latest install`.
- [ ] **Step 3:** Configure `app.json` (scheme, `expo-router` plugin, `expo-notifications` plugin, iOS & Android permissions) and `tsconfig.json` (`@/*` -> `./src/*`).

### Task 2: HSK 1–6 Dataset & Theme Tokens
**Files:**
- Create: `src/data/hsk-hanzi.json`, `src/data/hsk-hanzi.ts`, `src/theme.ts`, `src/data/hsk-hanzi.test.ts`
- [ ] **Step 1:** Write `src/data/hsk-hanzi.test.ts` validating all entries have `id`, `hanzi`, Unicode tone-marked `pinyin` (no digits `1-5`), `meaning`, and `hskLevel` 1–6, with entries in every level 1–6.
- [ ] **Step 2:** Create `src/data/hsk-hanzi.json` (curated, accurate HSK 1–6 entries) and `src/data/hsk-hanzi.ts` (types & `getHanziByLevels`, `getHanziById`).
- [ ] **Step 3:** Create `src/theme.ts` with Light/Dark Apple-inspired color tokens and CJK typography scale.
- [ ] **Step 4:** Run tests and verify pass.

### Task 3: Local Storage & Deck State Machine
**Files:**
- Create: `src/storage/study-storage.ts`, `src/storage/study-storage.test.ts`, `src/hooks/use-study-deck.ts`, `src/hooks/deck-reducer.ts`, `src/hooks/deck-reducer.test.ts`
- [ ] **Step 1:** Write unit tests for `study-storage.ts` (load defaults, save/load progress, selected HSK levels, notification settings) using an in-memory `AsyncStorage` mock.
- [ ] **Step 2:** Implement `src/storage/study-storage.ts`.
- [ ] **Step 3:** Write unit tests for `deck-reducer.ts` (filtering by HSK levels, prioritizing review queue, swipe right -> `known`, swipe left -> `review`, single-step `undo`, `focusCard(hanziId)`).
- [ ] **Step 4:** Implement `src/hooks/deck-reducer.ts` and `src/hooks/use-study-deck.ts`.
- [ ] **Step 5:** Run tests and verify pass.

### Task 4: Rich Notification Card Snapshot & Scheduler (Option A)
**Files:**
- Create: `src/components/notification-card-renderer.tsx`, `src/notifications/card-snapshot.ts`, `src/notifications/scheduler.ts`, `src/notifications/scheduler.test.ts`
- [ ] **Step 1:** Write unit tests for `computeNextNotificationDates` (cadence `1h`/`2h`/`4h`, overnight quiet hours `22:00–08:00`, daytime quiet hours, disabled toggle).
- [ ] **Step 2:** Implement `src/notifications/scheduler.ts` (iOS `attachments` + Android `NotificationChannel` + deep-link `data: { hanziId }`).
- [ ] **Step 3:** Implement `src/components/notification-card-renderer.tsx` (two-column huge Hanzi left, stacked Pinyin + meaning right) and `src/notifications/card-snapshot.ts` (`react-native-view-shot` -> `FileSystem.cacheDirectory`).
- [ ] **Step 4:** Run tests and verify pass.

### Task 5: Swipe Deck UI, Settings Modal & Expo Router Wiring
**Files:**
- Create: `src/app/_layout.tsx`, `src/app/index.tsx`, `src/app/settings.tsx`, `src/screens/deck/index.tsx`, `src/screens/deck/swipe-card.tsx`, `src/screens/settings/index.tsx`, `src/components/hsk-pill.tsx`
- [ ] **Step 1:** Implement `src/components/hsk-pill.tsx` (minimal HSK badge + `Known` / `In Review` counts).
- [ ] **Step 2:** Implement `src/screens/deck/swipe-card.tsx` (Reanimated + Gesture Handler 60fps card, tap-to-reveal Pinyin/meaning, directional green/coral tints & labels, `expo-haptics`).
- [ ] **Step 3:** Implement `src/screens/deck/index.tsx` (card stack, Undo button, Know/Review fallback buttons, empty state, offscreen `NotificationCardRenderer` ref).
- [ ] **Step 4:** Implement `src/screens/settings/index.tsx` (HSK 1–6 multi-select pills, notification toggle, cadence `1h`/`2h`/`4h`, quiet hours picker, test-notification trigger).
- [ ] **Step 5:** Wire `src/app/_layout.tsx`, `src/app/index.tsx`, `src/app/settings.tsx` including notification tap listener navigating to `/?hanziId=...`.

### Task 6: Verification Before Completion
- [ ] **Step 1:** Run `npx tsc --noEmit` — 0 errors.
- [ ] **Step 2:** Run full unit test suite — all tests pass.
- [ ] **Step 3:** Verify `expo-doctor` / `npx expo config` parses cleanly.
