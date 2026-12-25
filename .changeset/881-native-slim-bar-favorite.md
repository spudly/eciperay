---
"@eciperay/app": patch
---

Enable the saved/favorite button on the native recipe detail slim bar (#881): the native shell now derives which recipe a RecipeDetail drill is showing from its route params, and TabNavigator supplies the contextual header's favorite action for that recipe — its state comes from the viewer's saved list (#794) and pressing it saves or unsaves through the discovery API, invalidating the saved-recipes cache. A signed-out viewer's press goes to the sign-in stack instead of saving. The web side of #881 already shipped in #989; this completes the native side.
