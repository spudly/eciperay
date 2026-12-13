---
"@eciperay/client": patch
"@eciperay/server": patch
"@eciperay/types": patch
"@eciperay/web": patch
"@eciperay/app": patch
---

Repair missing ingredients and missing steps in the same AI pass (#1083): deterministic `missing-step` detection joins the recipe warnings (a preparation-class ingredient no step references, or a step referencing a preparation no step performs, carrying the implicated ingredient/step IDs); the consolidated linking pass now runs repair FIRST — reparse the source URL for imports (recovered source data wins), then AI completion in the same pass (missing ingredient with a sensible quantity, or the missing preparation step, flagged AI-added and validated) — and linking/collective/rewording run on the completed data (order: repair → link/collective → reword). When repair fails on a missing ingredient, linking stays disabled (#1075) and the pass reports the failure. Editor and Admin Data Quality surfaces apply repairs as author/admin-accepted proposals, never silently.
