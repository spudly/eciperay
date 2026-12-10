---
"@eciperay/client": patch
"@eciperay/web": patch
"@eciperay/app": patch
---

Move the migrated AppShellPage (#995) and CookingModePage (#997) host copies into @eciperay/client (#1033, Stephen's corrected 2026-12-09 decision): page, fixtures, stories, and dedicated per-page tests, one copy each, now live in `packages/client/src`, exported from `@eciperay/client`'s public entry, instead of `packages/web/src/pages/`. Web's AppShell, useShellBannerProps, useFeedbackBubbleProps, and CookingModeHost and native's CookingModeScreen, CookingModeParts, and TabNavigator now import the pages (and their types) from `@eciperay/client`; no app import of a migrated page from `@spudly/ui` remains (the server package's SSR shell keeps importing the DS AppShellPage from `@spudly/ui` — it pins the ^11 line). Behavior preserved.
