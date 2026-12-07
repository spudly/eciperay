---
'@eciperay/client': patch
---

Burn down the remaining autofix-class ESLint warnings in @eciperay/client for
#858: `formatYieldLabel` in recipeListDisplay no longer uses a logical-or
fallback flagged by `@typescript-eslint/prefer-nullish-coalescing` — the trimmed
yield text is bound once and returned when non-empty, otherwise the servings
label, preserving the exact prior behavior for null, undefined, empty, and
whitespace-only yield text. A re-audit on current master found the other two
rules in this tranche (`prefer-optional-chain` and
`non-nullable-type-assertion-style`) already at zero in packages/client, so no
other source changes were needed. No behavior change and no exports changed.
