---
"@eciperay/server": patch
---

Whole-fruit and whole-vegetable count ingredients now count toward recipe nutrition (#1354): lines like "1 whole Navel orange" or "½ orange" that carry no weight or volume unit resolve through a staple backstop of USDA reference portions (a medium navel orange at 140 g, plus apple, banana, lemon, lime, avocado, onion, and other common whole items, with size qualifiers selecting the matching reference portion) when the matched source entry's portion data misses. A whole item with no backstop entry still returns no grams and surfaces as partial rather than inventing a weight.
