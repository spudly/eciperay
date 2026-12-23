---
"@eciperay/server": patch
---

Count-item ingredients that carry no weight or volume unit now count toward recipe nutrition for more common items (#1382): blueberries resolve at ~1.5 g each and sandwich cookies (Oreo / Golden Oreo) at ~11 g each through the whole-item backstop, and a lemon slice resolves at ~7 g through a new part-item backstop instead of being priced as a whole lemon. Source portions still win over these backstops, and an item with no entry still returns no grams and surfaces as partial rather than inventing a weight.
