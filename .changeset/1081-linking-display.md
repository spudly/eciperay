---
"@eciperay/client": patch
"@eciperay/server": patch
"@eciperay/types": patch
"@eciperay/web": patch
"@eciperay/app": patch
---

Show resolved collective references on the linking display surfaces (#1081, tranche 2b). When an AI linking suggestion resolves a collective reference ("the vegetables"), the recipe editor (web and app) now lists each resolution — term, step, and the ingredients it expanded to — below the form, computed by the new shared `resolvedCollectiveDisplays` helper in `@eciperay/client`. The admin data-quality Run linking action returns its resolutions expanded for display (`resolvedCollectives` on the action result, with step numbers and ingredient names), and the data-quality page shows them after a run, replacing the list on every run so a run that resolved none clears the previous one.
