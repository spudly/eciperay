---
"@eciperay/app": patch
---

Fix the Android Recipes header search flashing open and instantly closing (#949): expanding the field swaps the native-stack header's title slot, and the header remount made the auto-focused field report a blur in the same beat as the expansion, which the empty-term blur rule collapsed immediately — so tapping "Search" never opened search. The field now collapses only on a genuine blur: one that arrives after the field has actually held focus and outside the expansion grace window. A user who focuses the field and moves focus away with an empty term still collapses it, and typing still filters through the existing search state.
