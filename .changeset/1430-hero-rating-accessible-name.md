---
"@eciperay/client": patch
---

Give the recipe detail hero ratings overlay an accessible name in its display-only form (#1430): on a signed-out recipe detail page the outlined star overlaid at the top-right of the hero photo exposed no accessible name, so a screen-reader user could not tell what it meant. The display form of RatingStars now renders as one labelled image when a label is supplied, and the hero overlay supplies one — "Your rating" / "Community rating" with the rated value for a rated recipe, and "No community ratings yet" for the collapsed unrated star. The press form and unlabelled displays are unchanged.
