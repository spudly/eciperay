---
'@eciperay/client': patch
'@eciperay/web': patch
'@eciperay/app': patch
---

Meal plan drag-and-drop UI for #646 tranche 4, wiring the DS
#965 render props that @spudly/ui 16.1.0 ships: on web, a
DndContext around the meal plan detail page binds
`renderEntryDragHandle` / `renderMemberDragHandle` to dnd-kit
draggables and `renderDayDropTarget` / `renderEntryDropTarget`
to droppables (days, entries, and meal entries), feeding the
DS `isDropTarget` / `isDropActive` outline state while a drag
is in flight. Drag-end resolves through a new shared client
outcome (`mealPlanDragOutcomeForDragIds`): entry drops are the
existing `moveEntry` plan edit; a recipe entry dropped on a
meal joins it; a member dropped on another meal moves between
meals; a member dropped on a day wraps into a new meal there.
Both hosts also gain the "Move to day…" picker — the non-drag
alternative on web and the primary cross-day path on native,
where long-press drag is not wired (the DS page renders its
own lists, so react-native-draggable-flatlist has no host
list to own).
