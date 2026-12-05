---
"@eciperay/server": patch
---

Fix URL import failing on Facebook Reels and TikTok videos: when a fetched page has no structured recipe data, the importer now falls back to the recipe text in the page's description (og:description / Twitter / meta description, or the description embedded in the page's data) through the same text-to-recipe extraction used for pasted-text imports, keeping the original URL as the source. Pages with neither structured data nor usable description text now fail with a specific error naming both missing sources instead of a generic one.
