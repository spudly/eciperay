---
'@eciperay/server': patch
'@eciperay/client': patch
'@eciperay/types': patch
---

Run recipe warnings during import and repair before save (#1068): URL, text, image, and bulk imports now compute recipe warnings on the extracted recipe before it is saved — generating ingredient references in the shared import path so the full warning set applies — expand collective mentions ("add the spices") to the named ingredients via the AI linking pass's rewording where it can, and include the warnings that remain in the import response so the importer sees them at import time instead of discovering them on a later view. Bulk import results carry each created recipe's warnings, and the client import API types expose them (`ImportResult.warnings`).
