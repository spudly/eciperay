---
"@eciperay/client": patch
---

Complete the ImportTextPage migration (#1004, DS #1137): the host module in @eciperay/client is now the full inlined copy of the design-system page instead of a thin delegation wrapper over @spudly/ui/pages. The page code lives in the host package; only its genuinely reused widgets (Alert, Button, FormScreenLayout, Text, TextAreaField) and BigFooterShell stay behind the @spudly/ui subpath exports — the page composes no DS views. Behavior, props, stories, and tests are unchanged.
