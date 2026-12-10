---
"@eciperay/client": patch
"@eciperay/web": patch
"@eciperay/app": patch
---

Move the migrated host pages into @eciperay/client (#1033, DS #1137 program): AddRecipeMenuPage (#992), AdminDataQualityPage (#993), AiSessionPage (#994), and ConsentPreferencesPage (#996) — page, fixtures, stories, and dedicated per-page tests, one copy each — now live in `packages/client/src`, exported from `@eciperay/client`'s public entry, instead of `packages/web/src/pages/`. Web's AddPage, AdminDataQualityHost, AiSessionHost, and ConsentPreferencesHost and native's AddScreen and AiSessionFlow now import the pages from `@eciperay/client`; no app import of a migrated page from `@spudly/ui` remains (TagsPage was never migrated — no host copy exists — so TagsScreen keeps importing it from `@spudly/ui`). The web Storybook now also globs the client stories. Behavior preserved.
