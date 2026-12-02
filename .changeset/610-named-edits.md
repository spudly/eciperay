---
'@eciperay/web': patch
'@eciperay/app': patch
---

Wire the named-edits entry point (#610 final tranche): both
EditVersion hosts (web page, native screen) now control the
@spudly/ui 16.1 EditVersionPage shell's edit-name field — it opens
prefilled with the draft's existing change summary, and on save the
trimmed name is threaded into `versionsApi.put`'s `changeSummary`
(empty clears it), so the name the user types at the point of entry
is the label the version carries in its history.
