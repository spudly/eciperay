---
'@eciperay/server': patch
---

Enforce the #609 tranche-2 import-pipeline conditions: URL imports never assign the source site's photograph to the imported recipe, importers extract structured recipe fields only (no headnote/intro narrative), and any narrative description prose that survives a URL, text, or image import is rewritten in different words by an AI cleanup pass at import time — describing the dish itself only, with stories and source-author narrative stripped — or dropped entirely when the rewrite fails, so verbatim source prose is never saved.
