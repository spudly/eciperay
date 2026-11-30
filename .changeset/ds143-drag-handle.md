---
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/client': patch
---

Adopt @spudly/ui 14.3.0 and the DS drag-handle visual (#671): the web
recipe form's dnd-kit activator now renders the DS-rendered grip passed
through the list views' `renderDragHandle` slot instead of its own
"Drag" text and bordered styling, and the app deletes its dead host
sortable ingredient/instruction lists (which rendered host grips) —
their empty-row factories move to a standalone module the recipe form
imports. Drag behavior is unchanged: dnd-kit on web, the DS list views'
own grip on mobile.
