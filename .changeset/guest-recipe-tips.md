---
'@eciperay/web': patch
---

Recipe tips on the guest recipe detail (#635, final tranche): the web
guest host (`RecipeGuestHost`) now passes the recipe's tips to
@spudly/ui 15's guest overview `cookingTipLabels` prop (DS #939,
mirroring the owner overview's plural prop from DS #918) — one
"Tip: …" label per tip, in array order, omitted entirely when the
version has no tips so tipless recipes render no tip lines. Guest
viewers (signed-out visitors and signed-in non-owners) now see a
recipe's tips on the public/guest detail, completing #635.
