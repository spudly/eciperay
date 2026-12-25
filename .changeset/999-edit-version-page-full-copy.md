---
"@eciperay/client": patch
---

Complete the EditVersionPage migration (#999, DS #1137): the host module in @eciperay/client is now the full inlined copy of the design-system page instead of a thin delegation shell over @spudly/ui/pages. The page code lives in the host package; only its genuinely reused widgets stay behind the @spudly/ui subpath exports. Behavior, props, stories, and tests are unchanged.
