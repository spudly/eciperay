---
"@eciperay/web": patch
---

Migrate AiSessionPage from @spudly/ui into the host (#994, DS #1137 program): the page's single host module now lives at `packages/web/src/pages/AiSessionPage.tsx`, with its stories, fixtures, and dedicated test beside it in the web package only, and AiSessionHost renders the host-local module. The host module delegates to the DS-exported page view — @spudly/ui exports pages only from its root, so the DS page's widgets and view (BigFooterShell, ChatTranscript, RecipePreviewView, SessionShell, and the rest) are not importable by a host copy. No app-package files change: the native AiSessionFlow keeps composing the DS-exported page directly. Behavior preserved.
