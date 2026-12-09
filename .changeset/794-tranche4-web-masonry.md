---
"@eciperay/web": patch
---

Web masonry discovery foundation (#794, tranche 4): the web host's half of the masonry contract is pinned by a new RecipesPage test — discovery items reach the DS page in exact ranked-feed order and load-more pages append in order, which is the reading order the masonry layout distributes round-robin — and `docs/manual-tests.md` gains the web masonry discovery cases (signed-in + signed-out, web-only) for the release-finalization sweep. The masonry rendering itself is gated on spudly/design-system#1148 (RecipesPage rendering its discovery items through MasonryGrid on web; @spudly/ui is pages-only, so the hosts cannot compose the grid themselves); the hosts adopt it via a version bump when it lands, per the tranche-2/#1108 and tranche-3/#1140 pattern.
