---
"@eciperay/types": patch
"@eciperay/client": patch
"@eciperay/server": patch
---

Admin data-quality queue (#831): a new admin-only aggregate endpoint (`GET /admin/data-quality`, behind `requireAdmin`) lists recipes across all users with warnings or missing data — warnings computed with the shared `recipeWarnings` module (now importable server-side via the `@eciperay/client/recipeWarnings` subpath), plus no-image, no-provenance, and never-linked flags — and admin action endpoints run the in-page fixes: generate image (the existing `autoGenerateRecipeImage` flow, metered to the owner), run the deterministic + AI linking pass and persist its links, set provenance (the #609 validation, now including an explicit `unknown` source that satisfies the provenance requirement), AI reword of description + instructions landing as a new activated recipe version (private recipes only), and make-public (refused until provenance is set). The client gains an `admin` API module and an `adminDataQuality` query key for the web host page, whose @spudly/ui composition is tracked in spudly/design-system#1001.
