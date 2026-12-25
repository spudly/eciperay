---
"@eciperay/client": patch
---

Complete the ImportImagePage migration (#1002, DS #1137): the host module in @eciperay/client is now the full inlined copy of the design-system page instead of a thin delegation wrapper over @spudly/ui/pages. The page code lives in the host package; only its genuinely reused widgets (Alert, Button, FormScreenLayout, Text, TextSkeleton) and BigFooterShell stay behind the @spudly/ui subpath exports — the page composes no DS views, so no dependent view copies with it. Behavior, props, stories, and tests are unchanged.
