---
"@eciperay/client": patch
---

Complete the MealCookingModePage migration (#1009, DS #1137): the host module in @eciperay/client is now the full inlined copy of the design-system page instead of a thin delegation wrapper over @spudly/ui/pages. The page code lives in the host package; only its genuinely reused widgets and views stay behind the @spudly/ui subpath exports. Behavior, props, stories, and tests are unchanged.
