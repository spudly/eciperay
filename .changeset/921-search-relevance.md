---
"@eciperay/client": patch
---

Recipe list searches now order by relevance (#921): while a search is present, the list filter builder sends sort 'relevance' instead of the filter state's default 'newest', so the server's relevance ranking (#612) actually applies on the web and app recipe lists — an exact title match like the Ninja Creami recipe surfaces first instead of being buried by recency among fuzzy near-misses. A sort the user explicitly picked still wins, and browsing without a search keeps the newest-first default.
