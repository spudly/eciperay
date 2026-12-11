---
"@eciperay/client": patch
---

Collective-mention recipe warnings are now link-aware (#1081, tranche 1): a step whose stored ingredient links resolve the collective it names (two or more linked ingredients the step text does not name — the signature of a resolved collective) no longer warns, so running linking actually clears the warning it fixes. Steps whose links do not cover the collective still warn, at the first uncovered step.
