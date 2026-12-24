import type {FC} from 'react';
import {RecipeFormPage as RecipeFormPageView} from '@spudly/ui/pages';
import type {RecipeFormPageProps} from '@spudly/ui/pages';

export type {RecipeFormPageField, RecipeFormPageOption, RecipeFormPageProps} from '@spudly/ui/pages';

/**
 * RecipeFormPage (#1017, DS #1137 migration): the recipe form's view layer —
 * the split view half of Eciperay's `RecipeForm` — as one controlled page: one
 * prop + one change callback per scalar field, tag options as { value, label }
 * view-models with the selectable Badge row (or TagList's loading state while
 * `loadingTags`), the version-diff presentation as host-computed data
 * (`changedFields`, `revertLabels`, the changed-list banner lines, and the
 * revert intents), and the image, sortable ingredient / instruction lists, tips
 * editor, pending-image dialog, image-crop dialog, ingredient- links section,
 */
/**
 * and linking walk-through each rendered from its data prop.
 * The hosts own the form state and everything the audit leaves app-side:
 * parent-version diffing, the AI description/image calls, image upload, field
 * validation, and submission — `onSubmit` is a bare intent.
 */
/**
 * This is the page's ONLY host module (Stephen, 2026-12-09: one host copy per
 * migrated page) — it lives in @eciperay/client (#1033, the shared package both
 * hosts already depend on), with its fixtures, stories, and test beside it,
 * once.
 * There is no second copy in either host package: web's RecipeFormHost and
 * native's RecipeForm host render this module imported from @eciperay/client
 * instead of importing the page from @spudly/ui directly.
 */
/**
 * The three shells that compose it — ManualEntryPage (#1008), EditRecipePage
 * (#998), and EditVersionPage — are already migrated host modules in this
 * package.
 * The hosts keep their drag containers (dnd-kit on web, DraggableFlatList on
 * native) and bind the handle through the data props' `renderDragHandle`.
 *
 * This host page follows the repo's established pattern for DS pages whose
 * widgets are not package exports (see FeedbackPage, #1000, MealDetailPage,
 */
/**
 * #1010, and RecipeDetailPage, #1016): @spudly/ui exports pages only from its
 * root, and the DS RecipeFormPage composes DS widgets and views at internal DS
 * paths (design-system `main` src/pages/eciperay/RecipeFormPage.tsx), none a
 * package root export in the published @spudly/ui this host pins, each
 * genuinely reused across many DS pages, so per the issue's step 2 they all
 * stay behind the DS page export: - BigFooterShell (+ BigFooterData,
 * BigFooterShellHeader types) — widgets/content/BigFooter - Button —
 * widgets/actions/Button - ButtonRow — widgets/actions/ButtonRow - Alert —
 */
/**
 * widgets/feedback/Alert - ChangedListBanner —
 * widgets/feedback/ChangedListBanner - Badge — widgets/data/Badge - TagList —
 * widgets/data/TagList - TextField — widgets/form/TextField - TextAreaField —
 * widgets/form/TextAreaField - LabeledField — widgets/form/LabeledField -
 * LabeledGroup — widgets/form/LabeledGroup - EqualColumns —
 * widgets/form/EqualColumns - Col — widgets/layout/Col - ScrollRegion —
 * widgets/layout/ScrollRegion - RevertAction — views/eciperay/RevertAction -
 * RecipeImageView — views/eciperay/RecipeImageView - RecipeIngredientListView —
 */
/**
 * views/eciperay/RecipeIngredientListView - RecipeInstructionListView —
 * views/eciperay/RecipeInstructionListView - RecipeImageCropView —
 * views/eciperay/RecipeImageCropView - RecipeIngredientLinksView —
 * views/eciperay/RecipeIngredientLinksView - RecipeIngredientLinkingView —
 * views/eciperay/RecipeIngredientLinkingView - RecipePendingImageView —
 * views/eciperay/RecipePendingImageView - RecipeTipsEditorView —
 * views/eciperay/RecipeTipsEditorView No dependent view is consumed only by
 * this page — the shells render the page itself, not its composed views — so
 */
/**
 * none copies into the host.
 * So this host copy delegates to the DS-exported RecipeFormPage view, passing
 * every prop straight through, and re-exports `RecipeFormPageProps`,
 * `RecipeFormPageField`, and `RecipeFormPageOption`, the types host modules
 * consume (all three are package root exports in the pinned @spudly/ui).
 */
/**
 * The data props' nested view contracts (the list rows, the crop rectangle, the
 * walk-through options) are not root exports, so host modules that need those
 * shapes take them from `RecipeFormPageProps` itself — no new type names are
 * invented here.
 * Behavior is exactly the DS page's.
 * The full inlined copy can replace this delegation unchanged once the DS
 * exports the widgets and views from the package root and this host bumps
 * @spudly/ui.
 */
export const RecipeFormPage: FC<RecipeFormPageProps> = props => {
  return <RecipeFormPageView {...props} />;
};
