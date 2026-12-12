---
"@eciperay/server": patch
"@eciperay/client": patch
"@eciperay/types": patch
---

Collective-mention rewording (#1081 final tranche): the AI linking pass now also proposes each resolved collective's step text rewritten to name the ingredients explicitly (`rewordedSteps`, validated server-side against the resolved collectives; `original`-provenance recipes never receive rewordings, and matcher-only fallbacks return none). Reworded state is persisted as `recipes.instructions_reworded_at` (migration 040), exposed on the recipe detail type, stamped when a rewording is accepted/applied (including the import path's reworded flag) and cleared on hand edits of instructions/ingredients. The editor shows the proposed text alongside each resolved collective and applying the proposal applies it to the form (never silently); the Data Quality admin action applies rewordings directly as a NEW recipe version so the change can be reverted.
