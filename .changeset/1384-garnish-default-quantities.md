---
"@eciperay/server": patch
---

Quantity-less garnish ingredients now count toward recipe nutrition (#1384): at import, a garnish line with no quantity (zest, writing icing, sprinkles, a citrus slice, or any line noted as for garnish/decoration) is assigned a small standard default — zest 2 g, icing 5 g, sprinkles 2 g, a citrus slice 7 g, other garnishes 2 g — marked in its notes as an assumed quantity, and the same default applies when nutrition is recomputed for recipes imported earlier. The amounts are not hardcoded: they live in the database reference-weight store (migration 047, kind 'garnish', seeded from the values above), so correcting one is a data operation, never a code change. Substantive ingredients missing an amount, and "to taste" lines, stay quantity-less and uncounted rather than receiving an invented amount.
