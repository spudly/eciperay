---
"@eciperay/server": patch
---

Fix URL imports producing empty instruction steps (#871): the schema.org parser now flattens HowToSection entries (the NYT Cooking shape, where steps nest in itemListElement) into real steps, drops instruction entries with no text instead of saving empty step rows, and counts an import that still ends up with no non-empty steps as a handled failure so it is visible in the production log pipeline instead of succeeding silently.
