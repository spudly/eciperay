---
"@eciperay/web": patch
---

Meal plan month view drag-and-drop (#962): month-cell entries now drag between days in the calendar view itself. The DS month cells in @spudly/ui 17.2.0 (DS #1121) render real bordered entries through the same drag render props the week/day views use, and the web host's single DndContext and shared drag-id encodings already cover the month grid — this change records that wiring explicitly on the meal plan detail page and adds host tests proving a month-view drag (onto another day, and onto another entry) resolves through the same moveEntry whole-plan save as a week-view drag. Week/day drag behavior is unchanged.
