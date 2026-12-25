---
"@eciperay/client": patch
---

Complete the ImportReviewPage migration (#1003, DS #1137): the host module in @eciperay/client is now the full inlined copy of the design-system page instead of a thin delegation wrapper over @spudly/ui/pages. The page code lives in the host package; only its genuinely reused widgets (Alert, Button, ButtonRow, FormScreenLayout, PreviewCard, SelectField, Text, TextField, Thumbnail), RecipePreviewView, and BigFooterShell stay behind the @spudly/ui subpath exports — no dependent view is consumed only by this page, so no view copies with it. Behavior, props, stories, and tests are unchanged.
