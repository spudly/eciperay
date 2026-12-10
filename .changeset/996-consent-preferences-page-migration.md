---
"@eciperay/web": patch
---

Migrate ConsentPreferencesPage from @spudly/ui into the host (#996, DS #1137 program): the page's single host module now lives at `packages/web/src/pages/ConsentPreferencesPage.tsx`, with its stories, fixtures, and dedicated test beside it in the web package only, and ConsentPreferencesHost (the pre-existing consent host container, moved from the page file) renders the host-local module; the web route now renders ConsentPreferencesHost. The host module delegates to the DS-exported page view — @spudly/ui exports pages only from its root, so the DS page's widgets (BigFooterShell, Button, ButtonRow, Col, ScreenContainer, SectionCard, Text, TextSkeleton) are not importable by a host copy. No app-package files change: the consent surface is web-only. Behavior preserved.
