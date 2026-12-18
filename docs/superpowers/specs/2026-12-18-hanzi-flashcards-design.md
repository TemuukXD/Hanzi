# Hanzi Flashcards — Design Spec

**Date:** 2026-12-18  
**Platform:** Expo (React Native + TypeScript), iOS primary + Android compatible  
**Storage:** Local-first (`AsyncStorage`), zero backend/auth

## 1. Intent & Aesthetic (`impeccable`)
A minimal, distraction-free Chinese Hanzi flashcard app inspired by Apple Notes:
- **Light & Dark Mode** natively via `useColorScheme()` and semantic theme tokens (`#FAF9F6` / `#FFFFFF` light, `#121214` / `#1C1C1F` dark).
- **Typography-first**: Large, high-contrast Hanzi (`96pt`) centered with generous whitespace; Unicode tone-marked Pinyin (`mā`, `má`, `mǎ`, `mà`) and concise English meaning.
- **No gamification bloat**: No streaks, leaderboards, or cluttered dashboards—only `Known` vs. `In Review` counts and HSK 1–6 filtering.

## 2. Rich Notification Approach (Option A — Approved)
- **Option A (Approved)**: Render an offscreen two-column flashcard (`NotificationCardRenderer`: huge Hanzi on the left, tone-marked Pinyin stacked over English meaning on the right) to a high-DPI PNG in `FileSystem.cacheDirectory` using `react-native-view-shot`, then attach it to `expo-notifications` (`attachments` on iOS; Android channel + formatted `hanzi · pinyin — meaning` text so it works cleanly on Android test devices too).
- **Option B (Rejected)**: Native SwiftUI `UNNotificationContentExtension` via Config Plugin—requires macOS/Xcode, paid Apple Developer App Group + Extension Bundle ID, and cannot be built/tested on Windows/Android.

## 3. Core Flows
1. **HSK 1–6 Dataset**: Bundled `src/data/hsk-hanzi.json` with `id`, `hanzi`, `pinyin` (Unicode tone marks only), `meaning`, `hskLevel` (1–6).
2. **Swipe Deck**:
   - Tap card to reveal Pinyin + English meaning (`expo-haptics` light impact).
   - Swipe Right (**Remembered**): marks `known`, removes from Review Queue, cancels pending notification for that card.
   - Swipe Left (**Review**): adds to Review Queue (`review`), captures/caches PNG card, schedules local notification.
   - **Undo**: single-step undo restores previous card, prior status, and notification schedule.
3. **Notification Scheduler**:
   - Pulls due items from the Review Queue.
   - User-configurable toggle, cadence (`1h` / `2h` / `4h`), and quiet hours (e.g., `22:00`–`08:00`).
   - Tapping a notification opens the app directly to that `hanziId`.
