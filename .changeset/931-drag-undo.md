---
"@eciperay/app": patch
"@eciperay/web": patch
---

Extend meal-plan undo to meal-content drags (#931): dragging a recipe entry onto a meal, moving a member between meals, or wrapping a member onto a day now offers an Undo snackbar like plan-entry drags and deletes already did, and Undo restores the plan entries and the pre-drag contents of every meal the drag wrote (deleting the meal a wrap-to-day drag created). Both hosts share the extended undo restore path in the client core.
