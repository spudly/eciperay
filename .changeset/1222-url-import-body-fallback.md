---
"@eciperay/server": patch
---

Fall back to page body text when a URL import finds no structured recipe data (#1222): pages that publish the recipe as ordinary post text only — no Recipe JSON-LD and no usable recipe text in the meta description — now extract the main article content from the fetched page (boilerplate, navigation, headers/footers, and script/style payloads stripped, capped at the text-import plain-text maximum) and run it through the same Claude parsing pipeline the text-import route uses, instead of returning 422. Successful fallback imports record the same `import_url` provenance with the source URL as a structured-data import; pages whose body yields no recipe text keep the existing 422 and message, and the structured-data path is unchanged.
