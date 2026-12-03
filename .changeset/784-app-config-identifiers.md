---
'@eciperay/app': patch
---

Declare the app identifiers in `packages/app/app.json` (`ios.bundleIdentifier` and `android.package`, both `com.eciperay`, matching the committed native projects) so the `expo-share-intent` config plugin — which unconditionally reads `config.ios.bundleIdentifier` — no longer crashes generating the release Expo config, unblocking the Android release AAB build (#784).
