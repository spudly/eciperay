---
'@eciperay/server': patch
---

Fix the By-ingredient browse picker 500ing in production (#1090): LIST_INGREDIENT_NAMES_SQL paired SELECT DISTINCT with ORDER BY lower(name), which Postgres rejects (42P10). The query now dedupes with GROUP BY, keeping the same case-insensitive alphabetical picker results.
