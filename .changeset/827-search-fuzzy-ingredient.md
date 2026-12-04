---
"@eciperay/server": patch
---

Fix recipe search fuzzy matching pairing unrelated short ingredient names (#827): ingredient fuzzy matches are now word-level and length-aware — an ingredient word must be within one character of the query word's length at the normal trigram threshold, or clear a strong 0.5 similarity on its own — so searching "salmon" no longer returns every recipe that lists salt (similarity('salt', 'salmon') ≈ 0.33), while title typo tolerance ("chiken" → chicken) keeps working. The relevance similarity bonus uses the same length-windowed ingredient words.
