---
'@eciperay/types': patch
'@eciperay/server': patch
'@eciperay/client': patch
'@eciperay/app': patch
'@eciperay/web': patch
---

Store and show schema.org totalTime on imported recipes (#899): URL import now reads `totalTime` and stores it as `totalTimeMin` on the recipe version (migration 034), so a totalTime-only source no longer imports with no time info. The stored total is shown on the recipe detail page through the existing total-time label, used as the list-card time when no cook time is recorded, carried through edits, exports, and clones, and emitted as `totalTime` in the recipe JSON-LD.
