---
"@eciperay/types": patch
"@eciperay/server": patch
"@eciperay/client": patch
---

Fix nutrition totals silently excluding unmatched ingredients (#1276): a refresh that skips any ingredient now stores status 'partial' with a disclaimer stating the totals are partial instead of presenting them as complete ('ready'), a standard large egg (50 g) counts for count-unit egg lines so an egg can no longer drop out of the totals, meal/plan aggregation contributes partial portions while inheriting the 'partial' status, and recipe cards label partial satiety as 'Satiety partial'.
