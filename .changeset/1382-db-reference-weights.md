---
"@eciperay/server": patch
---

Count-item reference weights move out of code into the database (#1382): the new `count_item_reference_weights` table, seeded from the former hardcoded tables plus blueberries (~1.5 g), sandwich cookies (~11 g), and a lemon slice (~7 g), is consulted after source and matched-food portions, so those lines in the Frosted Blueberry Loaf now count toward nutrition and adding a reference weight is a data operation, never a code change.
