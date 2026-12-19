---
"@eciperay/web": patch
"@eciperay/app": patch
---

Profile now wires the Hidden recipes list in both hosts (#794 R1): the web page and the native screen load the viewer's hidden recipes, pass them to the design-system ProfilePage's `hiddenRecipes` prop beside Show less, and Unhide removes a hard hide — invalidating the hidden list, saved and feed queries, and discovery queries so the recipe returns to discovery.
