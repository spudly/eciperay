---
'@eciperay/app': patch
'@eciperay/web': patch
---

Retire the hosts' local Icon components (#668): DS surfaces select
their own icons from semantic identity (DS #880, @spudly/ui 14.1+), so
the web and app Feather registries are deleted. The web
StaleVersionHint is deleted with them — the DS recipe page already
renders stale-version markers itself — and the web recipe-warnings
banner now uses the same ⚠ text marker as the app banner, keeping its
DS warning tokens. The app tab bar no longer renders host-picked
glyphs: the tabs pass identity only (route name + label) and render
label-only, the documented default for tabs no DS surface maps,
because @spudly/ui exports no tab-bar surface for the
react-navigation chrome.
