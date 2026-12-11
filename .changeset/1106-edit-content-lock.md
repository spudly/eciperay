---
'@eciperay/server': patch
'@eciperay/web': patch
'@eciperay/app': patch
---

Unlock recipe content in the plain Edit flow (#1106): EditRecipePage and EditRecipeScreen no longer pass `contentLocked` to the recipe form, and the `contentLocked` plumbing is removed from RecipeFormHost and RecipeForm, so ingredients, instructions, and tips edit like any other field and the "locked on the active version / create a draft" banner never renders there. On the server, `PUT /recipes/:id` no longer returns 409 for a content change on the active version — a content change (ingredients, instructions, or tips) on a non-editable version now versions transparently: the submitted content is written to a new version derived from the active one and becomes current in the same transaction, leaving the old version restorable from history. Metadata-only saves and editable-version saves keep writing in place.
