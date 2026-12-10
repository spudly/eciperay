---
"@eciperay/web": patch
---

Migrate CookingModePage from @spudly/ui into the host (#997, DS #1137 program): the page's single host module now lives at `packages/web/src/pages/CookingModePage.tsx`, with its stories, fixtures, and dedicated test beside it in the web package only, and CookingModeHost (the former CookingModePage host, with its tests) renders the host-local module. The host module delegates to the DS-exported page view — @spudly/ui exports pages only from its root, so the DS page's widgets and views (FullScreenShell, SwipeShellView, RatingForm, StepOverlay, ScaledIngredientsView, and the rest) are not importable by a host copy. No app-package files change: the native CookingModeScreen keeps composing the DS-exported page directly. Behavior preserved.
