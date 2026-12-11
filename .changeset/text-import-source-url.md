---
"@eciperay/client": patch
"@eciperay/server": patch
---

Text imports can record a source URL (#1056): `ImportTextSchema` accepts an optional `sourceUrl` (validated as a URL, like the URL-import path), `importFromText` threads it through the parse and `prepareImportedRecipeInput` so the saved recipe carries `sourceUrl`, and a text import with a source URL records provenance exactly as a URL import does (`import_url` with the URL as detail) while bare text imports keep `import_text`. `@eciperay/client`'s `importText` accepts a `sourceUrl` option and the web and app paste-text forms collect an optional Source URL and pass it through.
