---
"@eciperay/web": patch
"@eciperay/app": patch
---

Migrate AdminDataQualityPage from @spudly/ui into the host (#993, DS #1137 program): the page, its stories, and its tests are copied from spudly/design-system `main` into both host packages (web `src/pages/`, native `src/screens/`). The web route now renders AdminDataQualityHost, which renders the host-local page copy; the native copy is hosted beside the screens (admin has no native route today). The host copies delegate to the DS-exported page view — @spudly/ui exports pages only from its root, so the DS page's widgets and views are not importable by the host copy. Behavior preserved.
