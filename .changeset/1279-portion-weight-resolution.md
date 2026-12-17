---
"@eciperay/server": patch
---

Resolve count-unit gram weights from the matched source entry's own portion data (#1279): USDA foodPortions and branded serving sizes and Open Food Facts serving sizes are captured at match time and stored on the ingredient nutrition cache row, the gram conversion consults those portions for count units (slices, cloves) before giving up, and when a matched entry carries no usable portions a one-time AI portion estimate is stored, flagged so totals built from it are marked as AI-estimated. Count lines that still cannot resolve keep the #1276 partial behavior.
