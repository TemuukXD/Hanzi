# Unsigned iOS Release `.ipa` Build Plan

> **For agentic workers:** Executing inline via `superpowers:executing-plans`.

**Goal:** Prepare this Expo SDK 58 app for a standalone unsigned iOS Release `.ipa` build on GitHub Actions (`macos-latest`) suitable for free sideloading via Sideloadly / AltStore / SideStore.

## Findings from Audit
1. **`app.json`**:
   - Currently missing `ios.buildNumber`.
   - `expo-notifications` plugin defaults `enableRemoteNotifications = true`, which injects the `aps-environment` entitlement into the iOS entitlements plist. Setting `"enableRemoteNotifications": false` cleanly omits `aps-environment` for local-only Option A notifications.
   - `ios.bundleIdentifier` is `com.hanzi.flashcards` (valid reverse-DNS identifier).
2. **`assets/hanzi.db` & `metro.config.js`**:
   - `assets/hanzi.db` is **17.1 MB** (17,928,192 bytes) — under 25 MB and tracked in git (`git ls-files assets/hanzi.db` verified).
   - `metro.config.js` already adds `'db'` to `config.resolver.assetExts`.
   - `src/db/sqlite-client.ts` copies `require('../../assets/hanzi.db')` via `expo-asset` + `expo-file-system` into `Paths.document/SQLite/hanzi-v1.db` and attaches it as `dict` to a separate writable `user_progress.db`, so re-sideloading a newer `.ipa` preserves user progress.
3. **Dependencies in CI**:
   - `package-lock.json` is present; CI should use `npm ci --legacy-peer-deps` (matching the local `react@19.3.0` / `react-dom@19.3.1` peer resolution).
   - `scripts/build-hanzi-db.mjs` uses Node 26 built-in `node:sqlite`, so Node 20 can run the Expo build directly since `assets/hanzi.db` is already committed; the fallback step checks if `assets/hanzi.db` is missing and builds it only if needed.

## Changes
1. **`app.json`**: Add `"buildNumber": "1"` under `expo.ios` and `"enableRemoteNotifications": false` under the `expo-notifications` plugin config.
2. **`.github/workflows/build-ios-unsigned.yml`**: Add `workflow_dispatch` job on `macos-latest` covering checkout, Node 20 setup, `npm ci --legacy-peer-deps`, `hanzi.db` existence check, `npx expo prebuild --platform ios --clean`, `pod install`, unsigned `xcodebuild` (`-configuration Release -sdk iphoneos -derivedDataPath build CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=""`), sanity check for `main.jsbundle` and bundled `.db` asset inside the `.app`, `Payload/` zip into `app-unsigned.ipa`, and `actions/upload-artifact@v4` (`ios-unsigned-ipa`).
3. **Verification**: Run `npx tsc --noEmit`, `npx expo export --platform ios`, and validate `.github/workflows/build-ios-unsigned.yml` syntax.
