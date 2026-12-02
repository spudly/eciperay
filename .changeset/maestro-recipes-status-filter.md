---
'@eciperay/app': patch
---

Fix the Maestro 02-recipes flow (#773): DS 16 removed the recipe Status filter, and the chooser buttons expose only their visible labels in the Android hierarchy, so the flow now adds the Sort filter by its visible label instead of asserting the removed "Add Status filter" control.
