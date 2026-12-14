import {
  RecipeDetailPage as RecipeDetailPageView,
  type RecipeDetailPageProps,
} from '@spudly/ui';

// Every DS page type is re-exported here so the host modules
// that consume them — web's RecipeDetailPage route page,
// RecipeDetailHost, and RecipeGuestHost, native's
// RecipeDetailScreen and RecipeDetailView, the client's own
// recipeAttribution, the page's dedicated test, the story
// fixtures, and the stories — take them from @eciperay/client
// instead of @spudly/ui directly. All the DS page types are
// package root exports in the pinned @spudly/ui, so no host
// module needs to derive a shape from the props and no new
// type name is invented here.
export type {
  RecipeDetailPageAttribution,
  RecipeDetailPageComments,
  RecipeDetailPageConfirmation,
  RecipeDetailPageCookLog,
  RecipeDetailPageCookLogForm,
  RecipeDetailPageCookLogFormValues,
  RecipeDetailPageGuestOverviewProps,
  RecipeDetailPageGuestReadyProps,
  RecipeDetailPageHistoryProps,
  RecipeDetailPageIngredient,
  RecipeDetailPageIngredientsProps,
  RecipeDetailPageInstruction,
  RecipeDetailPageInstructionsProps,
  RecipeDetailPageLifecycle,
  RecipeDetailPageNutritionFact,
  RecipeDetailPageNutritionFactKind,
  RecipeDetailPageNutritionProps,
  RecipeDetailPageOverviewProps,
  RecipeDetailPageProps,
  RecipeDetailPageRatings,
  RecipeDetailPageReadyProps,
  RecipeDetailPageSharing,
  RecipeDetailPageSharingConsentSpan,
  RecipeDetailPageSubstitution,
  RecipeDetailPageTag,
  RecipeDetailPageVersionHistoryEntry,
  RecipeDetailPageVersionHistoryProps,
  RecipeDetailPageWarnings,
} from '@spudly/ui';

/**
 * RecipeDetailPage (#1016, DS #1137 migration): Eciperay's
 * recipe detail screen as one controlled page with a state
 * union — `loading` renders the skeleton shell, `notFound`
 * and `unavailable` render the DS-owned message cards, and
 * `ready` splits on the `viewer` discriminator into the
 * owner form (hero, metadata, description, Ingredients,
 * Instructions, Start Cooking, action rows, substitutions,
 * versions history with Restore intents, cook history with
 * the cook-log form, nutrition, sharing, and comments) and
 * the guest form (the shared overview / ingredients /
 * instructions sections, the hero ratings overlay, and
 * comments when the recipe has them, with no CTA bar). The
 * hosts keep all state and business logic — the recipe,
 * versions, and cook-log queries, every mutation, and
 * navigation — and drive the view entirely through props.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09:
 * one host copy per migrated page) — it lives in
 * @eciperay/client (the shared package both hosts already
 * depend on), with its fixtures, stories, and test beside
 * it, once. There is no second copy in either host package:
 * web's RecipeDetailPage route page renders this module
 * through its RecipeDetailHost / RecipeGuestHost hosts and
 * native's RecipeDetailScreen / RecipeDetailView render it
 * too, instead of importing the page from @spudly/ui
 * directly. The hosts keep their data fetching, view-model
 * mapping, mutations, and navigation; the server does not
 * consume it.
 *
 * This host page follows the repo's established pattern for
 * DS pages whose widgets are not package exports (see
 * FeedbackPage, #1000, MealCookingModePage, #1009,
 * MealDetailPage, #1010, and MealsHubPage, #1014):
 * @spudly/ui exports pages only from its root, and the DS
 * RecipeDetailPage composes DS widgets, views, and context
 * at internal DS paths (design-system `main`
 * src/pages/eciperay/RecipeDetailPage.tsx), none a package
 * root export in the published @spudly/ui this host pins,
 * each genuinely reused across many DS pages, so per the
 * issue's step 2 they stay behind the DS page export:
 * - BigFooterShell (+ BigFooterData type) — widgets/content/BigFooter
 * - Button — widgets/actions/Button
 * - ButtonRow — widgets/actions/ButtonRow
 * - TextLink — widgets/actions/TextLink
 * - Toolbar — widgets/actions/Toolbar
 * - CenteredText — widgets/content/CenteredText
 * - MessageCard — widgets/content/MessageCard
 * - SectionHeading — widgets/content/SectionHeading
 * - Badge — widgets/data/Badge
 * - MarkableRow — widgets/data/MarkableRow
 * - MetadataBadge — widgets/data/MetadataBadge
 * - NutritionPanel (+ NutritionFact, NutritionFactKind,
 *   and NutritionPanelData types) — widgets/data/NutritionPanel
 * - StepList — widgets/data/StepList
 * - TagList — widgets/data/TagList
 * - Text — widgets/data/Text
 * - Thumbnail — widgets/data/Thumbnail
 * - Alert — widgets/feedback/Alert
 * - BoxSkeleton — widgets/feedback/BoxSkeleton
 * - SkeletonBone — widgets/feedback/SkeletonClock
 * - TextSkeleton — widgets/feedback/TextSkeleton
 * - NumberStepper (+ CircledStepButton) — widgets/form/NumberStepper
 * - RatingForm — widgets/form/RatingForm
 * - RatingStars (+ RatingStarsSize type) — widgets/form/RatingStars
 * - SuggestionPanel — widgets/form/SuggestionPanel
 * - Col — widgets/layout/Col
 * - MainLandmark — widgets/layout/MainLandmark
 * - Row — widgets/layout/Row
 * - ScrollRegion — widgets/layout/ScrollRegion
 * - ScrollShell — widgets/layout/ScrollShell
 * - BottomSheet — widgets/overlays/BottomSheet
 * - PositionedOverlay — widgets/overlays/PositionedOverlay
 * - LogEntryCard — views/eciperay/LogEntryCard
 * - ConfirmActionView (+ ConfirmActionViewProps type) —
 *   views/eciperay/ConfirmActionView
 * - RecipeCommentsView (+ RecipeCommentsViewProps type) —
 *   views/eciperay/RecipeCommentsView
 * - RecipeSharingView (+ RecipeSharingViewProps and
 *   RecipeSharingConsentSpan types) — views/eciperay/RecipeSharingView
 * - StatusMessage — views/shared/StatusMessage
 * - tokens — tokens/index
 * - isWeb — widgets/platform
 * - TagColorName type — themes/tagColors
 * - PresetValueOption type — widgets/form/PresetValueSelector
 * The LoadingScope context and the voice surface (useVoice)
 * are package root exports in the pinned @spudly/ui, which
 * changes nothing, as the page body stays in the DS. So
 * this host copy delegates to the DS-exported
 * RecipeDetailPage view, passing every prop straight
 * through, and re-exports the prop types host modules
 * consume. Behavior is exactly the DS page's — including
 * its loading / not-found / unavailable states and the
 * owner/guest form split, which both hosts' screens rely
 * on. The full inlined copy can replace this delegation
 * unchanged once the DS exports the widgets from the
 * package root and this host bumps @spudly/ui.
 */
export function RecipeDetailPage(props: RecipeDetailPageProps) {
  return <RecipeDetailPageView {...props} />;
}
