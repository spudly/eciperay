---
"@eciperay/web": patch
---

Migrate AdminDataQualityPage from @spudly/ui into the host (#993, DS #1137 program): the page, its stories, and its tests are copied from spudly/design-system `main` into the web host package only (`src/pages/`) — the admin surface is web-only, so there is no native app copy. The web route now renders AdminDataQualityHost, which renders the host-local page copy. The host copy delegates to the DS-exported page view — @spudly/ui exports pages only from its root, so the DS page's widgets and views are not importable by the host copy. Behavior preserved.
