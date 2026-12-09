---
"@eciperay/web": patch
---

Migrate AppShellPage from @spudly/ui into the host (#995, DS #1137 program): the page's single host module now lives at `packages/web/src/pages/AppShellPage.tsx`, with its stories, fixtures, and dedicated test beside it in the web package only, and the web AppShell (plus the shell banner and feedback-bubble hooks) renders the host-local module. The host module delegates to the DS-exported page view — @spudly/ui exports pages only from its root, so the DS page's widgets and views (BigFooterShell, AppTopBar, ContextualTopBar, LazySlot, ConsentBannerView, TabBarView, FeedbackBubbleView, and the rest) are not importable by a host copy. No app-package files change: the native TabNavigator keeps using the DS-exported nav-item kind type, and the server and client packages keep composing the DS-exported page and its types directly (they cannot import from the web package). Behavior preserved.
