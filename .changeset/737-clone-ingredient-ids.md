---
'@eciperay/server': patch
---

Fix recipe version creation failing with `ingredients_pkey` (#737): `cloneVersionChildren` copied source ingredient IDs verbatim when cloning a version, colliding with the source rows' primary keys. Cloned ingredients now receive fresh IDs via an old-to-new mapping, and each cloned instruction's `ingredient_references` are remapped through that mapping so they resolve to the cloned version's own ingredients.
