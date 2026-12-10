---
"@eciperay/client": patch
"@eciperay/web": patch
---

Fix browser print on recipe details pages (#1065): the browser's own print (Ctrl+P / browser menu) printed the full page — app header, footer, hero, and screen layout — because the page had no print styling; only the Print button produced the clean recipe format, from a purpose-built iframe document. @eciperay/client now exports `buildPrintBodyHtml` (the print document's body markup, from the same builder the button uses) and the web detail hosts (owner and guest) render it in a print-only `PrintRecipeSheet`, portaled to `<body>` and hidden on screen; the web print CSS hides everything else under `@media print` and shows only the sheet with styles mirroring the print document, so both print paths produce the same clean recipe format. The Print button's output and mechanism are unchanged.
