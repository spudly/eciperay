---
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/client': patch
---

Bump @spudly/ui to 16.3.0 across the web, app, and client hosts
(hotfix lane for DS #1023): 16.3.0 carries the platform-split picker
fix that restores the React Native bundle broken by 16.2.0's
compiled-entry routing (DS #1023, fixed by DS PR #1024), plus the
AdminDataQualityPage (DS #1001), the shared AdminSectionNav
(DS #1018), MealPlanPickerPanel (DS #986), the MealPlanDetailPage
undo snackbar (DS #1016), the RecipesPage title prop (DS #984),
first-person voice copy (DS #1000), and the combined
guest/owner RecipeDetailPage (DS #1013). This bump unblocks the
pending eciperay release (PR #808), whose head is red on the
16.2.0 picker defect, and with it the #826 prod-verify checks.
