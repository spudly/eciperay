---
'@eciperay/server': patch
'@eciperay/client': patch
'@eciperay/web': patch
'@eciperay/app': patch
---

Fix saving a recipe version with ingredient links failing with an Internal Server Error (#729): the server's ingredient-reference validation unwrapped the database result incorrectly (`rows.map is not a function` on the pg QueryResult), so any save carrying `ingredientReferences` rolled back with a 500. The validation now reads the result's `rows` properly, and the editor's ingredient-link summary strings (step link summaries, unreferenced-ingredient warning, link dialog) are extracted into the Lingui catalogs so they render as text instead of literal message placeholders.
