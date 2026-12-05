---
'@eciperay/app': patch
'@eciperay/client': patch
'@eciperay/web': patch
---

Meal plan drag and delete now offer single-step Undo (#777, tranche 1):
after a drag (or a "Move to day…" move) or a delete on the meal plan
detail, a snackbar names the change and its Undo action restores the
plan's exact prior entries through the whole-plan save path. A second
edit replaces the pending undo, other edits clear it, and the snackbar
dismisses itself after 8 seconds.
