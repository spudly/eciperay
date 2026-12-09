---
"@eciperay/server": minor
---

Imports are now reworded at import time (#970): URL, image/OCR, and paste-text imports all run the existing #831 reword transformation (description + instruction prose rewritten in fresh wording; title, servings, times, ingredients, and step order/actions/temperatures/durations preserved) server-side before the recipe is saved, so the stored recipe is the reworded one from birth. Public-by-default (#609) applies only when the reword succeeds; if the reword step fails or is unavailable, the import still completes but lands private and is flagged for the Admin Data Quality queue (`needs-reword`, via the failure recorded as the first version's change summary — the same representation the admin reword action uses), where the manual reword action remains. A recipe reworded at import is not offered a redundant reword in the queue.
