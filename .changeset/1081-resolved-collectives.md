---
"@eciperay/server": patch
"@eciperay/client": patch
---

Report resolved collective references from the AI ingredient-linking pass (#1081, tranche 2). The linking prompt now asks the model to report each collective reference it expands ("the vegetables" → its member ingredients), the response schema carries the new `resolvedCollectives` field, and the merged proposal validates every reported resolution against the merged links — unknown steps or ingredients, empty terms, duplicates, and expansions with fewer than two linked members are dropped. Matcher-only fallback proposals report no resolutions. `@eciperay/client`'s `IngredientLinkProposal` gains the optional `resolvedCollectives` field (with the new `ResolvedCollectiveLink` type) so editor and data-quality surfaces can show what was resolved in a later tranche.
