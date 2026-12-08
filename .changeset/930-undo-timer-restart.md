---
"@eciperay/app": patch
"@eciperay/web": patch
---

Fix the meal-plan undo snackbar's auto-dismiss timer not restarting when a replacement undo has an identical message (#930): both hosts now key the timer on a per-capture id instead of the message text, so moving the same entry twice gets a full 8-second window for the second undo.
