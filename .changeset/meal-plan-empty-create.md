---
'@eciperay/server': patch
---

Meal plans can now be created empty: the meal plan input schema no
longer requires at least one entry, matching the details-only plan
form (#646 tranche 1) — creating a plan saves it empty and entries
are added on the plan's view page. Previously the create was
rejected with "Validation failed" and the form never left the
create page.
