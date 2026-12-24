---
'@eciperay/client': patch
---

Migrate RecipeDetailPage into @eciperay/client (#1016, DS #1137): the host
module is now the full implementation copied from the design-system page source
instead of a thin wrapper delegating to @spudly/ui, so nothing in eciperay
imports the page from @spudly/ui anymore. Dependent views consumed only by this
page copied into the host with it — LogEntryCard, RecipeCommentsView (with
CommentItem), and RecipeSharingView, plus the platformAccessibilityProps helper
they use; genuinely reused views (ConfirmActionView, StatusMessage) and all
widgets stay behind the @spudly/ui root export. Behavior, tests, and stories are
preserved by the copy.
