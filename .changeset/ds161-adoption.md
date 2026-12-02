---
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/client': patch
---

Bump @spudly/ui to 16.1.0 across the web, app, and client hosts
(#646 / #610): 16.1.0 adds the MealPlanDetailPage drag render props
(renderEntryDragHandle / renderMemberDragHandle / renderDayDropTarget /
renderEntryDropTarget, DS #965) and the EditVersionPage optional
edit-name field (DS #964). Both surfaces are opt-in props — no host
passes them yet, so this bump changes no rendered behavior; the #646
drag-UI wiring and the #610 named-edits wiring land as follow-on
tranches on top of it.
