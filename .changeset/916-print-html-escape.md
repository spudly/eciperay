---
'@eciperay/client': patch
---

fix(client): escape recipe content in buildPrintHtml so user text containing `<`, `>`, `&`, or quotes prints correctly and cannot inject markup into the print document (#916)
