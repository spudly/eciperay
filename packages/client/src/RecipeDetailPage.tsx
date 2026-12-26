import {BigFooterShell, type BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {type TagColorName} from '@spudly/ui/themes/tagColors';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {CenteredText} from '@spudly/ui/widgets/content/CenteredText';
import {ButtonRow} from '@spudly/ui/widgets/actions/ButtonRow';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {BoxSkeleton} from '@spudly/ui/widgets/feedback/BoxSkeleton';
import {TextSkeleton} from '@spudly/ui/widgets/feedback/TextSkeleton';
import {MarkableRow} from '@spudly/ui/widgets/data/MarkableRow';
import {NutritionPanel, type NutritionFact, type NutritionFactKind, type NutritionPanelData} from '@spudly/ui/widgets/data/NutritionPanel';
import {NumberStepper} from '@spudly/ui/widgets/form/NumberStepper';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {type PresetValueOption} from '@spudly/ui/widgets/form/PresetValueSelector';
import {BottomSheet} from '@spudly/ui/widgets/overlays/BottomSheet';
import {PositionedOverlay} from '@spudly/ui/widgets/overlays/PositionedOverlay';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {ScrollRegion} from '@spudly/ui/widgets/layout/ScrollRegion';
import {MainLandmark} from '@spudly/ui/widgets/layout/MainLandmark';
import {ScrollShell} from '@spudly/ui/widgets/layout/ScrollShell';
import {SectionHeading} from '@spudly/ui/widgets/content/SectionHeading';
import {MessageCard} from '@spudly/ui/widgets/content/MessageCard';
import {Badge} from '@spudly/ui/widgets/data/Badge';
import {MetadataBadge} from '@spudly/ui/widgets/data/MetadataBadge';
import {StepList} from '@spudly/ui/widgets/data/StepList';
import {SuggestionPanel} from '@spudly/ui/widgets/form/SuggestionPanel';
import {TagList} from '@spudly/ui/widgets/data/TagList';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextLink} from '@spudly/ui/widgets/actions/TextLink';
import {Thumbnail} from '@spudly/ui/widgets/data/Thumbnail';
import {Toolbar} from '@spudly/ui/widgets/actions/Toolbar';
import {RatingForm} from '@spudly/ui/widgets/form/RatingForm';
import {tokens} from '@spudly/ui/tokens/tokens';
import {LoadingScope} from '@spudly/ui/contexts/LoadingScope';
import {StatusMessage} from '@spudly/ui/views/shared/StatusMessage';
import {ConfirmActionView, type ConfirmActionViewProps} from '@spudly/ui/views/eciperay/ConfirmActionView';
import {useVoice} from '@spudly/ui/voice/Voice';
import {useState} from 'react';
import type {FC} from 'react';

import {CircledStepButton} from './CircledStepButton.js';
import {LogEntryCard} from './LogEntryCard.js';
import {RatingStars, type RatingStarsSize} from './RatingStars.js';
import {RecipeDetailFrame} from './RecipeDetailFrame.js';
import {SkeletonBone} from './SkeletonBone.js';
import {
  RecipeCommentsView,
  type RecipeCommentsViewProps,
} from './RecipeCommentsView.js';
import {
  RecipeSharingView,
  type RecipeSharingConsentSpan,
  type RecipeSharingViewProps,
} from './RecipeSharingView.js';

const pageCopy = {
  tweakManuallyLabel: 'Tweak manually',
  tweakLabel: 'Tweak',
  startCookingLabel: 'Start Cooking',
  scaleLabel: 'Scale',
  servingsLabel: (servings: number) => `${servings} servings`,
  servingsSheetTitle: 'Servings & scale',
  findingSubstitutionsLabel: 'Finding substitutions…',
  substitutionsTitle: 'Substitutions',
  editLabel: 'Edit',
  editDraftLabel: 'Edit draft',
  deleteLabel: 'Delete',
  currentLabel: 'Current',
  restoreLabel: 'Restore',
  historyHeading: 'History',
  logCookLabel: 'Log a cook',
  ingredientsHeading: 'Ingredients',
  instructionsHeading: 'Instructions',
  nutritionHeading: 'Nutrition',
};
/* eslint-disable max-lines -- single cohesive page component (hero, ingredients, instructions, nutrition, and sharing sections driven by one recipe state); splitting it would scatter one page across files (#902 T4) */

/**
 * RecipeDetailPage (#1016, DS #1137 migration): the page's ONLY host module —
 * the full implementation is copied from the DS page source
 * (spudly/design-system src/pages/eciperay) into @eciperay/client so the DS
 * original can be deleted (step 5, design-system#1231) and page changes no
 * longer wait on a DS release. Dependent views consumed only by this page
 * copied with it: LogEntryCard, RecipeCommentsView (+ its CommentItem), and
 * RecipeSharingView, plus the platformAccessibilityProps helper they use.
 */

/*
 * Genuinely reused views stay behind the DS widget export: ConfirmActionView
 * and StatusMessage are imported from @spudly/ui, as are all widgets.
 */

/**
 * RecipeDetailPage (#49): Eciperay's recipe detail screen as a controlled
 * @spudly/ui page component, following the RecipesPage pilot. The app keeps all
 * state and business logic — the recipe, versions, and cook-log queries, every
 * mutation (version activation, sharing, ratings, comments), navigation,
 * printing — and drives this view entirely through props: a view-model per
 * section in, intent callbacks out. Nothing here imports an app package or
 * fetches anything. The versions-history surface (#936) rides as a sibling data
 */

/*
 * prop (`versionHistory`): per- version rows in the history section with a
 * per-row Restore intent, confirmed through `restoreConfirmation`.
 *
 * Placement: page components live in src/pages and are exported from the
 * package root (#298) — pages are the package's only exports.
 *
 * Composition mirrors the app's RecipeDetailScreen + RecipeDetailChrome
 */

/*
 * (spudly/eciperay packages/app): a single ScrollRegion holding every section
 * in order. The #721 fidelity round (Stephen, 2026-11-20) fixed the order to
 * the visual direction's in-image flow — hero, metadata pill, serif title,
 * description, Ingredients, Instructions, Start Cooking, tip line — with
 * everything else (action rows, substitutions, history, nutrition) below Start
 * Cooking, each section under its own heading. The servings/scale controls left
 * the flow in #1067: a pill at the Ingredients heading opens them in a bottom
 */

/*
 * sheet. The page originally split the sections across a tab layout; #71
 * replaced the tabs with this single scrollable page, so the per-tab
 * view-models became section view-models and the tab state (activeTab /
 * onTabChange) left the contract.
 *
 * States: the app screen renders a full-screen loading gate while the recipe
 * loads, and — deliberately mirrored here — it has no distinct not-found or
 */

/*
 * error UI: a missing recipe stays on the gate. So the props are a union: `{
 * state: "loading" }` renders the skeleton shell (#278, tranche 4 — the
 * centered-Spinner pattern is deleted: the composition mirrors the ready
 * layout's sections in order — hero box bone, title and description bones, a
 * pill bone for the metadata badge, then bone regions under the real
 * Ingredients / Instructions / History / Nutrition headings), and `{ state:
 * "ready", ... }` renders the chrome and panels.
 */

/*
 *
 * One auth-aware page (#757): PublicRecipePage merged into this page — there is
 * no longer a separate public surface. The union also carries the public
 * surface's two error states, `notFound` and `unavailable`, as members with
 * DS-owned copy (the web messages verbatim, in the constants below), and the
 * ready member splits on the `viewer` discriminator: the owner form (this
 * page's original contract — versions, lifecycle, history, nutrition) and the
 */

/*
 * guest form (the public page's ready contract — the shared overview /
 * ingredients / instructions panels, ratings, and comments, inside
 * MainLandmark
 *
 * - ScrollShell at the page measure; no CTA bar anywhere since #974). The host
 *   picks the form from its auth state: the owner viewing their recipe gets the
 *   owner form; a signed-in non-owner or a signed-out visitor gets the guest
 */

/*
 *   form. One component renders both forms (#1013, Stephen's rescope
 *   2026-12-04): the shared sections — overview, ingredients, instructions —
 *   are single implementations below (OverviewSection, IngredientsSection,
 *   InstructionsSection, plus the shared servings badge + sheet and
 *   substitutions block), and each form is that one composition driven by its
 *   props: the variant differences (the meta pill's parts, the owner-only
 *   sections, the guest's tip lines last) arrive as data and placement, never
 */

/*
 *   as a second copy of a section. Parity between the forms is therefore
 *   structural — a single implementation cannot drift against itself — which is
 *   why the page-variant parity tests this page briefly carried are deleted:
 *   there is nothing left for them to police. (The shared library panels the
 *   guest form used to compose, RecipeOverviewPanel / RecipeIngredientsPanel,
 *   stay exported views for their other consumers; this page no longer composes
 *   them.)
 */

/*
 *
 * The cook-log form (#687): the history section's form is rendered by the page
 * itself — the DS RatingForm (the generalized cook-log form, #176) driven by
 * the history data + submit callbacks (`history.cookLogForm`). While the form
 * data is present, the form replaces the view's "Log a cook" button — the same
 * button-hides-while-open semantics the old render slot had. The cook-log
 * ENTRIES are display data and are view-modeled as props. #438 Part 3
 */

/*
 * view-modeled the sharing and comments sections on the ratings pattern below:
 * RecipeSharingView and RecipeCommentsView compose the sections from the shared
 * widgets, with every piece of state (pending selection, consent flag, drafts,
 * pending flags) crossing as controlled props and every mutation staying behind
 * a callback. The overview's `sharing` and `comments` data props render the
 * views; their former render slots were removed in #682 — the data props are
 * the only paths. The host's four confirmation dialogs (recipe delete, cook-log
 */

/*
 * delete, version activation, nutrition notice) are view-modeled the same way
 * through ConfirmActionView, carried on the ready props'
 * `recipeDeleteConfirmation`, `cookLogDeleteConfirmation`,
 * `restoreConfirmation`, and `nutritionNotice` data props. Ratings (#1067) are
 * view-modeled as two numbers plus press intents: ONE bare star row overlays
 * the hero image (no pane, no text — the full-width ratings card this page used
 * to compose is gone), showing the viewer's own rating when they have one and
 */

/*
 * the community average otherwise, and its press is a host callback to open
 * log-a-cook, where the rating is actually entered. Comments (#1067) render
 * only when the recipe already has them, and carry no composer: writing one
 * happens inside the host's log-a-cook flow, where rating and comment submit
 * together.
 *
 * Ephemeral state stays inside the view's components, mirroring the app
 */

/*
 * components they replace: the instructions section's active step lives in
 * StepList (the app's InstructionsTab holds it in useState), the scale row's
 * dynamic-factor state lives in ScaleSelector, and the servings sheet's open
 * state lives in ServingsScaleSheet. None is business state.
 *
 * The #119 de-styling pass (this tranche) rebuilt the page as a composition of
 * design-system components — ScreenShell + Toolbar chrome over a ScrollRegion,
 */

/*
 * panel Cols, and the widgets extracted from this page's clusters (RatingsCard,
 * NutritionPanel, LogEntryCard, StepList, MarkableRow, PresetValueSelector,
 * SuggestionPanel, SectionHeading, StatusMessage) — passing data and callbacks
 * only. The widgets the pass first extracted as this page's local copies
 * shipped as shared components — the deduped set in the #119 dedupe (#320), the
 * five this page's clusters still owned (PanelStack, Toolbar, LogEntryCard,
 * NutritionPanel) in the #119 extraction set (#331) — and the page now composes
 */

/*
 * those (PanelStack as a panel Col since #746); the chip components the first
 * extraction leaned on were retired in the dedupe, so the page's chip-shaped
 * actions render as Buttons. The pass is a refactor, not a redesign; the
 * treatment normalizations it makes are the design system's canonical ones,
 * each small and deliberate:
 *
 * - The description renders through Text's body variant (theme foreground ink; it
 */

/*
 *   was a fixed gray step).
 * - The overview Delete action renders as a danger-variant Button (it rendered
 *   danger7 ink).
 * - The print/share actions take Button's square icon-only md target (48px; they
 *   were a 48×40 Button with the glyph as a child — the glyph now crosses as
 *   the button's icon slot, in the button's own label ink at its standard glyph
 *   size).
 */

/*
 * - The transient action message renders through StatusMessage, mounted
 *   unconditionally so its polite live region announces the change (#318); the
 *   pass first rendered it as a conditional static centered line, which never
 *   announced.
 * - Panel block separations are the panel Col's 16px rhythm: the servings → scale
 *   separation (12px) and the missing-ingredients hint's offset (12px)
 *   normalize to it, as does the last cook-log entry's trailing separation (a
 */

/*
 *   per-entry bottom padding on top of the panel's own — the panel's padding
 *   now provides it, as parents own separation in this system).
 *
 * Documented deviations from the app's current rendering, all
 * presentation-only:
 *
 * - The instructions section's steps render flat in the numeral presentation
 */

/*
 *   (#721 fidelity round): no active card wash at all — an orange numeral and
 *   period beside the body text.
 * - Stale-rating hints left with the ratings card (#1067): the hero overlay is
 *   bare stars with no text, so there is no hint slot in the new treatment.
 * - The hero image frame's shape is the image's own aspect ratio (#721), measured
 *   and clamped inside Thumbnail's hero variant; the loading skeleton's hero
 *   bone holds the same fallback 4:3 shape.
 */

/*
 * - A hero image the host is still producing (#1068) renders as a skeleton bone
 *   in the hero slot while the overview's `isImagePending` is set and no image
 *   URL has arrived: the bone holds the HOST-supplied `imageAspectRatio` (the
 *   ratio is the host's data — it follows whatever image source the host uses,
 *   so no generation ratio is baked in here), or the hero frame's existing
 *   fallback shape when the host supplies none. The arrived image renders
 *   through Thumbnail with the same supplied ratio, so skeleton and image share
 */

/*
 *   one box and the swap shifts nothing. No lineHeight is set anywhere in this
 *   file (the #162 rule).
 */

// ---------------------------------------------------------------------------
// View-model types (DS-owned; the app maps its domain types at the
// boundary, as with RecipesPage's plain-string filter values).
// ---------------------------------------------------------------------------

/**
 * One version-history entry (#936): a past or current version of the recipe,
 * rendered as a row in the history section.
 */
export type RecipeDetailPageVersionHistoryEntry = {
  id: string;
  versionNumber: number;
  /**
   * The version's edit name ("Sear the chicken harder"). When absent, the row
   * falls back to `dateLabel`.
   */
  changeSummary?: string | null;
  /**
   * App-formatted date label ("Oct 12, 2026"): the row's fallback label when
   * there is no `changeSummary`.
   */
  dateLabel?: string | null;
  /**
   * The currently active version: its row is marked Current and carries no
   * Restore action.
   */
  isCurrent?: boolean;
};

/**
 * The versions-history data prop (#936), a sibling of `history` on the owner
 * ready props: the version rows plus the Restore intent. Omit the prop (or pass
 * null) to hide the version rows. Omit `onRestoreVersionPress` for the
 * read-only form — rows render without Restore actions. The host opens
 * `restoreConfirmation` from this intent and runs the restore mutation from
 * that dialog's `onConfirm`, so the callback itself never restores
 * unconfirmed.
 */
export type RecipeDetailPageVersionHistoryProps = {
  /**
   * The version rows to render, one per saved version of the recipe, in the
   * order supplied; each entry carries its own label and current-version
   * marker.
   */
  versions: RecipeDetailPageVersionHistoryEntry[];
  /**
   * Called with a version's id when the user presses that row's Restore action;
   * the host records the version and opens the restore confirmation rather than
   * restoring immediately. Absent, rows render without Restore actions (the
   * read-only form).
   */
  onRestoreVersionPress?: (versionId: string) => void;
  /** Restore mutation in flight: Restore buttons disable. */
  isRestorePending?: boolean;
};

export type RecipeDetailPageTag = {
  id: string;
  name: string;
  /**
   * The tag's color: a DS tag color token name, strictly typed (a raw hex is a
   * compile error) — resolved through the active theme for the pill tint and
   * label (#207). The host converts stored tag data to a name through
   * `tagColorNameForHex` first.
   */
  color: TagColorName;
};

export type RecipeDetailPageLifecycle = {
  /** The displayed version allows tweaking. */
  isEditable: boolean;
  /** Tweak-manually mutation in flight: its button disables. */
  isTweakPending?: boolean;
};

/**
 * The ratings view-model (#1067): ONE star row overlaid on the hero image, bare
 * stars with no pane and no text. The row shows the viewer's own rating when
 * they have one, and the community average otherwise (Stephen's PR #1071
 * comment, 2026-12-06: render only one rating). Both values are plain numbers
 * (the host's averages / star counts); the page owns the star rendering. Omit
 * the whole prop (or pass null) for no overlay.
 */
export type RecipeDetailPageRatings = {
  /**
   * Community average (0–5): rendered only when the viewer has no personal
   * rating.
   */
  communityRating?: number | null;
  /**
   * The viewer's own rating (0–5): rendered whenever present. When neither
   * rating exists the row collapses to a single large gray star — the recipe
   * cards' unrated affordance.
   */
  personalRating?: number | null;
  /**
   * Community-row press (legacy intent): used only when no personal press
   * intent is supplied. Omit for display-only.
   */
  onCommunityRatingPress?: () => void;
  /**
   * Row press: the host opens its log-a-cook flow, where the rating is entered
   * — whichever rating the row shows, its press prompts log-a-cook (Stephen,
   * 2026-12-06). Omit for a display-only row.
   */
  onPersonalRatingPress?: () => void;
};

// The sharing view-model lives with its view (#438 Part 3);
// the page's contract names are aliases.
export type RecipeDetailPageSharing = RecipeSharingViewProps;
export type RecipeDetailPageSharingConsentSpan = RecipeSharingConsentSpan;
/**
 * The comments view-model (#1067): the section renders ONLY when `comments` is
 * non-empty, so the composer members of RecipeCommentsViewProps leave this
 * contract — there is no standalone comment form on this page; writing a
 * comment happens inside the host's log-a-cook flow, where rating and comment
 * submit together. Editing and deleting an existing comment stay.
 */
export type RecipeDetailPageComments = Omit<
  RecipeCommentsViewProps,
  | 'draft'
  | 'onDraftChange'
  | 'onPost'
  | 'isPostPending'
  | 'composerLabel'
  | 'composerPlaceholder'
  | 'postLabel'
  | 'emptyMessage'
>;
/** A confirmation-dialog view-model (ConfirmActionView's props). */
export type RecipeDetailPageConfirmation = ConfirmActionViewProps;

/**
 * The attribution line's data (#945): the recipe's source, composed by the host
 * from its provenance data (eciperay #609) — a source name with the original
 * link for a URL import, cookbook identification text for a cookbook import.
 * The host composes the finished label; the DS owns only the rendering — the
 * label renders as a TextLink when `href` is present and as plain muted text
 * otherwise. Omit the overview's `attribution` prop (or pass null) and no
 * attribution line renders.
 */
export type RecipeDetailPageAttribution = {label: string; href?: string};

export type RecipeDetailPageOverviewProps = {
  /**
   * The hero image's URL, rendered at the top of the overview; absent or null
   * renders no image (the pending skeleton shows instead while `isImagePending`
   * is set).
   */
  imageUrl?: string | null;
  /**
   * Hero image still being produced by the host (#1068 — e.g. an auto-generated
   * image for a recipe imported without one): while true and no `imageUrl` is
   * present, the hero slot renders a loading skeleton in the hero box instead
   * of rendering nothing. When the image arrives the host passes its `imageUrl`
   * and clears this flag, and the image replaces the skeleton in the same box.
   * Omit (or pass false) and no skeleton renders — the not-pending, no-image
   * form renders exactly as before.
   */
  isImagePending?: boolean;
  /**
   * The hero image's aspect ratio (width / height), supplied by the HOST
   * (#1068): the ratio depends on the image source the host uses, so the design
   * system carries no ratio of its own and never substitutes one. The pending
   * skeleton holds a box at this ratio, and the arriving image's hero frame
   * holds the same ratio, so the swap has zero layout shift. Omit it and the
   * pending skeleton holds the hero frame's existing fallback shape, and an
   * arrived image keeps Thumbnail's measured-ratio behavior (#721).
   */
  imageAspectRatio?: number;
  /** The recipe's title, rendered as the overview heading. */
  title: string;
  /**
   * The recipe's description, rendered under the title; absent or null renders
   * no description line.
   */
  description?: string | null;
  /**
   * Source attribution (#945): a small line under the description. Omit (or
   * pass null) for no attribution line.
   */
  attribution?: RecipeDetailPageAttribution | null;
  /** Overview metadata values, app-formatted ("4", "15m", "30m"). */
  servingsLabel: string;
  /**
   * App-formatted prep time ("15m"): the overview metadata joins whichever
   * parts are present, so an absent label simply contributes nothing.
   */
  prepTimeLabel?: string;
  /**
   * App-formatted cook time ("30m"): same overview- metadata contract as
   * `prepTimeLabel`.
   */
  cookTimeLabel?: string;
  /**
   * The recipe's category, app-formatted ("Herb & Garlic"): the first part of
   * the metadata pill under the hero (#721). Optional — the pill joins
   * whichever parts are present.
   */
  categoryLabel?: string;
  /**
   * Total time, app-formatted ("45 min"): the metadata pill's second part
   * (#721). The app formats it from its own data — the DS never sums the
   * prep/cook label strings.
   */
  totalTimeLabel?: string;
  /**
   * Short cooking hints, app-supplied ("Tip: Let it rest for juicier meat"):
   * each entry renders as its own italic line under the Start Cooking action,
   * stacked in array order (#721; plural form #918 — replaces the singular
   * cookingTipLabel). Omit or pass an empty list for no lines.
   */
  cookingTipLabels?: string[];
  /** Transient feedback line ("Version activated"), app-held. */
  actionMessage?: string | null;
  /**
   * The cooking-mode destination (#248: navigation crosses as an href, not a
   * press callback); the host composes it from the recipe's route.
   */
  cookingHref: string;
  /**
   * Row action chips; each renders only when its callback is provided (the
   * pilot's rule — the app computes the can-edit/can-edit-draft conditions and
   * passes the callback only when the action applies).
   */
  onPrintPress?: () => void;
  /**
   * Called when the user presses the Share chip; the chip renders only when
   * this callback is provided (see the row-action note on `onPrintPress`
   * above).
   */
  onSharePress?: () => void;
  /**
   * The edit destinations (#248): each chip renders only when its href is
   * provided (the app computes the can-edit/can-edit-draft conditions and
   * passes the href only when the action applies).
   */
  editHref?: string;
  /**
   * The existing draft's edit destination: the "Edit draft" chip renders only
   * when this href is provided (see the edit-destinations note above).
   */
  editDraftHref?: string;
  /**
   * Create-a-draft action (#357): the draft action for a recipe with NO
   * existing draft — the host creates a draft version via mutation, then opens
   * the new draft in the version editor. That is mutation-then-navigate, which
   * Stephen's #248 borderline ruling (1) exempts from the href rule (the
   * `onTweakManuallyPress` precedent below: it creates a version, then
   * navigates), so it crosses as a press callback, not an href, and the host
   * does not pre-create drafts. It renders the same "Edit draft" button as
   */

/*
   * `editDraftHref`, only when provided AND there is no `editDraftHref` (an
   * existing draft opens through the href form instead). The host composes
   * visibility — it passes this callback only when the displayed version allows
   * a draft to be created.
   */
  onCreateDraftPress?: () => void;
  /**
   * Called when the user presses Delete; the chip renders only when provided,
   * and the host opens the delete confirmation (see `recipeDeleteConfirmation`
   * on the owner ready props) rather than deleting immediately.
   */
  onDeletePress?: () => void;
  /**
   * Lifecycle section; renders only when editable, exactly as the app's
   * OverviewActions returns null otherwise. Omit (or pass null) to hide the
   * section.
   */
  lifecycle?: RecipeDetailPageLifecycle | null;
  /**
   * Called when the user chooses to tweak the recipe manually; the host creates
   * a new version and opens it in the editor — mutation-then-navigate, so this
   * is a press callback rather than an href (the precedent the
   * `onCreateDraftPress` note above cites). The control renders only when this
   * callback is provided.
   */
  onTweakManuallyPress?: () => void;
  /**
   * The tweak destination (#248: navigation crosses as an href); the control
   * renders only when the href is provided.
   */
  tweakAiHref?: string;
  /**
   * The recipe's tags, rendered as tag chips in the overview in array order; an
   * empty list renders no chips.
   */
  tags: RecipeDetailPageTag[];
  /**
   * Hero ratings overlay (#1067): the star rows over the hero image; omit (or
   * pass null) for no overlay.
   */
  ratings?: RecipeDetailPageRatings | null;
  /**
   * The sharing section as data (#438 Part 3): renders RecipeSharingView after
   * the lifecycle section and before the tags.
   */
  sharing?: RecipeDetailPageSharing | null;
  /**
   * The comments section as data (#438 Part 3, #1067): renders
   * RecipeCommentsView in the details stack ONLY when it carries at least one
   * comment — an empty list renders no section at all.
   */
  comments?: RecipeDetailPageComments | null;
};

export type RecipeDetailPageIngredient = {
  id: string;
  /**
   * Row kind (#1081, eciperay #896 tranche 2): "ingredient" (default when
   * absent) or "heading" — an ingredient group heading whose text rides in
   * `label`; it renders as a group heading in the list, never as a markable
   * row. "recipe" (#1234, for eciperay #1063) is a component-recipe reference:
   * its servings-anchored label ("2 servings Yogurt Ranch Dressing") renders as
   * a link when `componentHref` is supplied and as plain text when the
   * component is unavailable, with an expandable preview of `componentChildren`
   * when they are supplied.
   */
  kind?: 'ingredient' | 'heading' | 'recipe';
  /**
   * The full scaled line, app-formatted ("1 1/2 lb chicken"). For a heading
   * row, the heading text. For a recipe row, the servings-anchored component
   * label.
   */
  label: string;
  /**
   * A recipe row's component recipe id (eciperay #1063: the host's view-model
   * already crosses it): the host's own identity for the referenced recipe —
   * the page renders from `componentHref`, never from this id.
   */
  componentRecipeId?: string;
  /**
   * A recipe row's destination (#248: navigation crosses as an href): when
   * supplied, the row's label renders as a link to the component recipe; when
   * absent — the component is unavailable — the label renders as plain text
   * with no link.
   */
  componentHref?: string;
  /**
   * A recipe row's child ingredient lines, app-formatted and already scaled by
   * the host: while the row is expanded, they render in its preview region
   * under the row. Absent or empty renders no expand control.
   */
  componentChildren?: RecipeDetailPageIngredient[];
  /**
   * Muted secondary metadata at the row's trailing edge (#1248, e.g.
   * per-ingredient nutrition "120 cal · 3g net carbs"), app-formatted:
   * forwarded to the row's MarkableRow `trailingNote`, which renders it in the
   * muted text color — the host supplies the finished string and never styles
   * it. When the row is also `isOptional`, the note and the "optional" marker
   * share the one trailing slot, joined ("120 cal · 3g net carbs · optional").
   * Absent renders no trailing note (beyond the optional marker, when set).
   * Heading and recipe rows render no trailing note.
   */
  trailingNote?: string;
  isOptional?: boolean;
  /**
   * Marked missing by the viewer: the row's checkbox checks (its text never
   * dims, #721 fidelity round) and the substitutions flow keys off it.
   */
  isMissing?: boolean;
};

export type RecipeDetailPageSubstitution = {
  /** The missing ingredient's name. */
  ingredient: string;
  /** App-formatted suggestions line (joined). */
  suggestions: string;
};

export type RecipeDetailPageIngredientsProps = {
  /**
   * The serving count the servings control currently shows; the host scales the
   * ingredient quantities to it and passes the scaled lines in `ingredients`.
   */
  servings: number;
  /**
   * Called with the new count when the user adjusts the servings control; the
   * host recomputes the scaled quantities and passes them back.
   */
  onServingsChange: (servings: number) => void;
  /**
   * Selected scale multiplier as a plain string: one of the presets ("0.5" |
   * "1" | "2") or any other positive number the dynamic scale button carries
   * ("4", "2.5"). The app maps the value back to servings — the servings
   * computation stays app-side.
   */
  scaleValue: string;
  /**
   * Called with the new scale string when the user picks a scale preset or the
   * dynamic scale value; the host maps it back to servings (see `scaleValue`
   * above).
   */
  onScaleChange: (value: string) => void;
  /**
   * The ingredient rows to render, in order — ingredient lines and group
   * headings, already scaled and formatted by the host.
   */
  ingredients: RecipeDetailPageIngredient[];
  /**
   * Called with an ingredient's id when its row is pressed; the host toggles
   * that ingredient's missing state, which the substitutions flow keys off.
   * Absent, rows are not pressable.
   */
  onIngredientPress?: (ingredientId: string) => void;
  /** Substitutions lookup in flight ("Finding substitutions…"). */
  loadingSubstitutions?: boolean;
  /**
   * Substitution suggestions for the marked-missing ingredients, rendered under
   * the list; absent or empty renders no suggestions section.
   */
  substitutions?: RecipeDetailPageSubstitution[];
};

export type RecipeDetailPageInstruction = {
  id: string;
  stepNumber: number;
  body: string;
  /**
   * Row kind (#1081, eciperay #896 tranche 2): "step" (default when absent) or
   * "heading" — a section heading whose text rides in `body`. Headings render
   * above each run of steps and NEVER consume a step number: display numbering
   * counts step rows only and is continuous across sections.
   */
  kind?: 'step' | 'heading';
  /**
   * A step's optional title (#1081 — HowToStep.name): renders as the step's
   * title above its body, composing into its StepList label.
   */
  title?: string | null;
};

export type RecipeDetailPageInstructionsProps = {
  /** Rendered sorted by stepNumber, as the app's tab sorts them. */
  instructions: RecipeDetailPageInstruction[];
};

export type RecipeDetailPageCookLog = {
  id: string;
  /** App-formatted date label ("Oct 12, 2026"). */
  dateLabel: string;
  starRating?: number | null;
  notes?: string | null;
};

export type RecipeDetailPageHistoryProps = {
  /**
   * Cook-log query in flight: the panel renders skeleton cook-log cards (#278,
   * tranche 4), as the app's tab returns early on loading.
   */
  loading?: boolean;
  /**
   * The cook-log entries to render in the history panel, in the order supplied;
   * an empty list renders the panel's empty treatment.
   */
  cookLogs: RecipeDetailPageCookLog[];
  /**
   * Renders the "Log a cook" button; hidden while the form slot renders
   * content.
   */
  onLogCookPress?: () => void;
  /**
   * Optional per-entry Delete action (eciperay#266): each cook-log entry
   * renders a Delete button only when this callback is provided, reporting the
   * entry's id. Confirmation, the delete mutation, and error surfacing stay
   * app-side, as with MealPlansPage's `onPlanDelete` — the view only reports
   * the intent. Omit it for a read-only history.
   */
  onDeleteCookLogPress?: (cookLogId: string) => void;
  /**
   * The cook-log form as data (#687): when present, the page renders the DS
   * RatingForm (light variant) in place of the "Log a cook" button. The form's
   * rating/notes state stays inside the form; only the submit view-model, the
   * skip intent, and the pending flag cross the boundary — the mutation itself
   * stays app-side.
   */
  cookLogForm?: RecipeDetailPageCookLogForm | null;
};

/** The cook-log form's submit view-model (#687). */
export type RecipeDetailPageCookLogFormValues = {
  rating: 1 | 2 | 3 | 4 | 5 | null;
  notes: string | null;
};

export type RecipeDetailPageCookLogForm = {
  onSubmit: (values: RecipeDetailPageCookLogFormValues) => void;
  onSkip: () => void;
  isPending: boolean;
  /** Defaults to the voice object's ratingForm title (#539). */
  title?: string;
  /** Defaults to the voice object's ratingForm notesPlaceholder (#539). */
  notesPlaceholder?: string;
  /** Defaults to the voice object's ratingForm secondaryLabel (#539). */
  secondaryLabel?: string;
};

// The nutrition view-model lives with NutritionPanel (the widget
// the #119 pass extracted from this page's nutrition section);
// the page's contract names are aliases, as with the ratings
// types above.
export type RecipeDetailPageNutritionFact = NutritionFact;
export type RecipeDetailPageNutritionFactKind = NutritionFactKind;
export type RecipeDetailPageNutritionProps = NutritionPanelData;

/**
 * The recipe-owner warnings data prop (#948, for eciperay #643): the host
 * computes the warning lines from its recipe data and supplies the finished
 * copy as data — a heading plus one string per warning line. The page renders
 * it as a warning Alert directly above the overview section (Alert's warning
 * severity carries the alert role / live semantics); omit the prop (or pass
 * null, or an empty `lines` list) and no warnings block renders. Owner form
 * only — guests never see owner warnings.
 */
export type RecipeDetailPageWarnings = {heading: string; lines: string[]};

type RecipeDetailPageOwnerReadyProps = {
  /**
   * The page footer data (#410): one footer object supplied by the host; see
   * BigFooter.
   */
  footer?: BigFooterData;
  /**
   * Discriminator naming the ready state: with it, the host passes the full
   * section data below and the page renders the complete owner composition.
   */
  state: 'ready';
  /**
   * Recipe-owner warnings (#948): rendered as a warning Alert above the
   * overview when present with a non-empty `lines` list; absent, null, or empty
   * renders nothing.
   */
  warnings?: RecipeDetailPageWarnings | null;
  /**
   * The viewer discriminator (#757): the ready union splits on it — the owner
   * form (this type) and the guest form (RecipeDetailPageGuestReadyProps).
   * Optional here so existing hosts, fixtures, and stories compile unchanged:
   * absent means the owner is viewing their own recipe.
   */
  viewer?: 'owner';
  /**
   * The versions-history surface (#936): per-version rows in the history
   * section, each non-current row carrying a Restore intent when the host
   * supplies the callback. Omit (or pass null) to hide the version rows.
   */
  versionHistory?: RecipeDetailPageVersionHistoryProps | null;
  /**
   * The overview section's data — hero, metadata, and action chips — rendered
   * at the top of the page.
   */
  overview: RecipeDetailPageOverviewProps;
  /**
   * The ingredients section's data: servings/scale controls and the scaled
   * ingredient rows.
   */
  ingredients: RecipeDetailPageIngredientsProps;
  /**
   * The instructions section's data: the numbered steps rendered below the
   * ingredients.
   */
  instructions: RecipeDetailPageInstructionsProps;
  /**
   * The history section's data: the recipe's cook logs and its log-a-cook
   * surface.
   */
  history: RecipeDetailPageHistoryProps;
  /** The nutrition section's data, rendered through the nutrition panel. */
  nutrition: RecipeDetailPageNutritionProps;
  /**
   * The recipe-delete confirmation (#438 Part 3): renders ConfirmActionView
   * beside the page shell when provided. The host opens it from the overview's
   * Delete intent and owns the mutation; the view-model carries the dialog's
   * open flag, pending flag, and error.
   */
  recipeDeleteConfirmation?: RecipeDetailPageConfirmation | null;
  /**
   * The cook-log-delete confirmation; same contract as
   * `recipeDeleteConfirmation`.
   */
  cookLogDeleteConfirmation?: RecipeDetailPageConfirmation | null;
  /**
   * The version-restore confirmation (#936, modeled on the former activation
   * confirmation #532): same contract as `recipeDeleteConfirmation`. The host
   * opens it from `versionHistory.onRestoreVersionPress` — recording the
   * pressed version and carrying its label in the title/description — instead
   * of restoring immediately; the restore mutation fires from the dialog's
   * `onConfirm`. Restoring is reversible, so hosts should pass `confirmTone:
   * "primary"` in the view-model.
   */
  restoreConfirmation?: RecipeDetailPageConfirmation | null;
  /**
   * The nutrition-error notice: a single-action ConfirmActionView (no cancel
   * label) the host opens when nutrition cannot be shown for a version.
   */
  nutritionNotice?: RecipeDetailPageConfirmation | null;
};

// ---------------------------------------------------------------------------
// Guest form (#757): the retired PublicRecipePage's ready contract,
// absorbed as this page's second ready form. A guest — a signed-in
// non-owner or a signed-out visitor — sees the public treatment:
// the shared overview / ingredients / instructions panels, the
// hero ratings overlay, and comments when present — and no CTA

// bar (#974: removed altogether). No
// account data in the view-model, no version picker, no
// lifecycle/sharing/cook-history/nutrition sections. The section
// shapes are this page's own (ingredients, instructions, ratings,
// comments), shared by both forms so they cannot drift apart.
// ---------------------------------------------------------------------------

export type RecipeDetailPageGuestOverviewProps = {
  /**
   * The hero image's URL, rendered at the top of the guest overview; absent or
   * null renders no image (the pending skeleton shows instead while
   * `isImagePending` is set).
   */
  imageUrl?: string | null;
  /**
   * Hero image pending (#1068): same contract as the owner overview's
   * `isImagePending` — while true and no `imageUrl` is present, the hero slot
   * renders the loading skeleton.
   */
  isImagePending?: boolean;
  /**
   * The hero image's host-supplied aspect ratio (#1068): same contract as the
   * owner overview's `imageAspectRatio`.
   */
  imageAspectRatio?: number;
  /** The recipe's title, rendered as the guest overview heading. */
  title: string;
  /**
   * The recipe's description, rendered under the title; absent or null renders
   * no description line.
   */
  description?: string | null;
  /**
   * Provenance attribution (#945): passed through to the shared overview
   * section; absent/null renders nothing.
   */
  attribution?: RecipeDetailPageAttribution | null;
  /** Overview stat band values, app-formatted ("4", "15m", "30m"). */
  servingsLabel: string;
  /**
   * App-formatted prep time ("15m"): the overview metadata joins whichever
   * parts are present, so an absent label simply contributes nothing.
   */
  prepTimeLabel?: string;
  /**
   * App-formatted cook time ("30m"): same overview- metadata contract as
   * `prepTimeLabel`.
   */
  cookTimeLabel?: string;
  /**
   * Short cooking hints, app-supplied ("Tip: Let it rest for juicier meat"):
   * each entry renders as its own italic line at the END of the guest
   * composition, stacked in array order (#939 — mirrors the owner overview's
   * plural cookingTipLabels, #918; placement moved to the end in #974). Omit or
   * pass an empty list for no lines.
   */
  cookingTipLabels?: string[];
  /**
   * The recipe's tags, rendered as tag chips in the guest overview in array
   * order; an empty list renders no chips.
   */
  tags: RecipeDetailPageTag[];
};

/**
 * The guest form carries no CTA bar (#974, Stephen's decision 2026-12-03): the
 * sign-up / save-a-copy / get-the-app card is REMOVED from the guest
 * composition altogether — not relocated — so nothing competes with the hero
 * photo on the first screen. The `ctas` view-model and its three intent
 * callbacks left the contract with it.
 */

export type RecipeDetailPageGuestReadyProps = {
  /**
   * The page footer data (#410): one footer object supplied by the host; see
   * BigFooter.
   */
  footer?: BigFooterData;
  /**
   * Discriminator naming the ready state: with it, the host passes the guest
   * section data below and the page renders the complete guest composition.
   */
  state: 'ready';
  /** The guest form's viewer: a signed-in non-owner, or a signed-out visitor. */
  viewer: 'signedIn' | 'signedOut';
  /**
   * The guest overview section's data — hero, metadata, and tags — rendered at
   * the top of the page.
   */
  overview: RecipeDetailPageGuestOverviewProps;
  /**
   * The ingredients section's data, shared with the owner form: servings/scale
   * controls and the scaled rows.
   */
  ingredients: RecipeDetailPageIngredientsProps;
  /**
   * The instructions section's data, shared with the owner form: the numbered
   * steps.
   */
  instructions: RecipeDetailPageInstructionsProps;
  /** Hero ratings overlay (#1067); omit (or pass null) to hide it. */
  ratings?: RecipeDetailPageRatings | null;
  /**
   * The comments section as data (#130 T7, #1067): renders RecipeCommentsView
   * ONLY when it carries at least one comment — an empty list renders no
   * section at all.
   */
  comments?: RecipeDetailPageComments | null;
};

/**
 * The ready union (#757): the owner form and the guest form, discriminated by
 * `viewer` (absent = owner).
 */
export type RecipeDetailPageReadyProps =
  RecipeDetailPageOwnerReadyProps | RecipeDetailPageGuestReadyProps;

export type RecipeDetailPageProps =
  | {
      /**
       * Discriminator naming the loading state: the host is still fetching the
       * recipe and the page renders the skeleton shell.
       */
      state: 'loading';
      /**
       * The page footer data (#410): one footer object supplied by the host;
       * see BigFooter.
       */
      footer?: BigFooterData;
    }
  | {
      /**
       * Discriminator naming the not-found state: the recipe does not exist (or
       * is not visible to the viewer) and the page renders its not-found
       * treatment.
       */
      state: 'notFound';
      /**
       * The page footer data (#410): one footer object supplied by the host;
       * see BigFooter.
       */
      footer?: BigFooterData;
    }
  | {
      /**
       * Discriminator naming the unavailable state: the recipe could not be
       * loaded and the page renders its unavailable treatment.
       */
      state: 'unavailable';
      /**
       * The page footer data (#410): one footer object supplied by the host;
       * see BigFooter.
       */
      footer?: BigFooterData;
    }
  | RecipeDetailPageReadyProps;

// ---------------------------------------------------------------------------
// Constants moved with the page (the pilot's rule for option sets
// and section copy).
// ---------------------------------------------------------------------------

// Recipe status left the page entirely in #955 (eciperay
// #610 removed the status concept): no status prop, no status
// badge, and no status-mutation affordances — the shared
// recipeStatusBadges map is deleted with its last consumer.

// Scale multipliers from the app's scaling constants; labels are
// presentation, the servings math stays app-side.
const SCALE_OPTIONS: PresetValueOption[] = [
  {value: '0.5', label: '½×'},
  {value: '1', label: '1×'},
  {value: '2', label: '2×'},
];

const PRESET_SCALE_FACTORS = [0.5, 1, 2] as const;

const PRECOMPOSED_FRACTIONS: [number, string][] = [
  [1 / 6, '⅙'],
  [1 / 5, '⅕'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [3 / 8, '⅜'],
  [2 / 5, '⅖'],
  [1 / 2, '½'],
  [3 / 5, '⅗'],
  [5 / 8, '⅝'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [4 / 5, '⅘'],
  [5 / 6, '⅚'],
  [7 / 8, '⅞'],
];

/**
 * A scale factor as the dynamic button shows it (Stephen's PR #1071 review,
 * 2026-12-06): a whole factor plainly ("4×"); a fractional one with a
 * precomposed single-character fraction when one exists ("2½×"); otherwise a
 * decimal rounded to the nearest tenth, prefixed "~" when that decimal is not
 * exact ("~0.3×" for 11 of 32 servings).
 */
function formatScaleFactor(factor: number): string {
  if (!Number.isFinite(factor) || factor <= 0) return '1×';
  const whole = Math.floor(factor);
  const fraction = factor - whole;
  if (fraction < 0.001) return `${whole}×`;
  if (fraction > 0.999) return `${whole + 1}×`;
  for (const [value, glyph] of PRECOMPOSED_FRACTIONS) {
    if (Math.abs(fraction - value) < 0.001) {
      return `${whole > 0 ? whole : ''}${glyph}×`;
    }
  }
  const rounded = Math.round(factor * 10) / 10;
  const exact = Math.abs(factor - rounded) < 0.001;
  return `${exact ? '' : '~'}${rounded.toFixed(1)}×`;
}

const COOK_LOG_EMPTY_MESSAGE =
  'No cooks logged yet. Log a cook here or finish a cooking session to record feedback for this version.';
const MISSING_INGREDIENTS_HINT =
  'Tap an ingredient to mark it missing and see substitutions below.';

// Error copy, verbatim from the web surface's error cards.
const NOT_FOUND_TITLE = 'Recipe not found';
const NOT_FOUND_MESSAGE = 'This recipe may be private or no longer available.';
const UNAVAILABLE_TITLE = 'Recipe unavailable';
const UNAVAILABLE_MESSAGE = 'This recipe link is invalid or has expired.';

// ---------------------------------------------------------------------------
// Overview section (the page header).
// ---------------------------------------------------------------------------

/**
 * The lifecycle block of the overview: the tweak actions of an editable
 * version. It is a design-system composition (a ButtonRow of Buttons); its
 * separation from the blocks around it is the overview panel Col's gap. The
 * actions were chips in the page's first extraction; the #119 dedupe retired
 * the chip components (buttons everywhere), so they render as small Buttons.
 *
 * The tweak controls split on the #248 ruling: "Tweak" navigates, so it is the
 */

/*
 * primary button's href form; "Tweak manually" is exempt — its primary job is
 * the mutation (create the draft, then open the editor), so it stays a callback
 * and the host does not pre-create drafts.
 */
const LifecycleSection: FC<{
  lifecycle: RecipeDetailPageLifecycle;
  onTweakManuallyPress: (() => void) | undefined;
  tweakAiHref: string | undefined;
}> = ({
  lifecycle,
  onTweakManuallyPress,
  tweakAiHref,
}) => {
  // The parent mounts this section whenever a lifecycle
  // exists (#1016 coverage restructure): gating on isEditable
  // there made this guard unreachable by construction.
  if (!lifecycle.isEditable) return null;
  return (
    <ButtonRow>
      {onTweakManuallyPress ? (
        <Button
          variant="secondary"
          size="sm"
          disabled={lifecycle.isTweakPending ?? false}
          onPress={onTweakManuallyPress}
        >
          {pageCopy.tweakManuallyLabel}
        </Button>
      ) : null}
      {tweakAiHref ? (
        <Button
          variant="primary"
          size="sm"
          href={tweakAiHref}
        >
          {pageCopy.tweakLabel}
        </Button>
      ) : null}
    </ButtonRow>
  );
};

/**
 * The owner warnings block (#948): the host-supplied heading and lines rendered
 * through the DS Alert in its warning severity — Alert owns the warning tone,
 * the severity icon, and the alert role / live semantics, so the warning is
 * announced as a warning and never carried by color alone. The heading renders
 * as the alert text's bold lead line, each warning line on its own line under
 * it. Renders nothing when the data is absent, null, or carries no lines. Its
 * inset is the section panels' own `l` inset, so the alert aligns with the
 * overview panel below it.
 */
const RecipeWarningsAlert: FC<{
  warnings: RecipeDetailPageWarnings | null | undefined;
}> = ({
  warnings,
}) => {
  if (!warnings || warnings.lines.length === 0) return null;
  return (
    <Col p="l">
      <Alert severity="warning">
        <Text variant="strong">{warnings.heading}</Text>
        {'\n'}
        {warnings.lines.join('\n')}
      </Alert>
    </Col>
  );
};

/**
 * The hero ratings overlay (#1067): ONE bare star row the PositionedOverlay
 * anchors INSIDE the hero image's top-right corner, close to the corner and
 * fully contained — no pane, no text. The row shows the viewer's own rating at
 * the large step when they have one, the community average at the small step
 * when they do not, and collapses to a single large gray star when neither
 * exists. The stars carry the dark outline so they read against the photo. The
 * row is one press target when the host supplies a press intent — the personal
 */

/*
 * intent first, since its press prompts log-a-cook whichever rating is showing
 * (Stephen's PR #1071 comment, 2026-12-06) — and a plain display row
 * otherwise.
 */
const HeroRatingsOverlay: FC<{ratings: RecipeDetailPageRatings}> = ({ratings}) => {
  const voice = useVoice();
  const {
    communityRating,
    personalRating,
    onCommunityRatingPress,
    onPersonalRatingPress,
  } = ratings;
  const hasPersonal =
    personalRating !== null &&
    personalRating !== undefined &&
    personalRating > 0;
  const hasCommunity =
    communityRating !== null &&
    communityRating !== undefined &&
    communityRating > 0;
  const shownRating = hasPersonal
    ? personalRating
    : hasCommunity
      ? communityRating
      : personalRating;
  const shownSize: RatingStarsSize = hasPersonal || !hasCommunity ? 'lg' : 'sm';
  const onPress = onPersonalRatingPress ?? onCommunityRatingPress;
  const label = hasPersonal
    ? voice.ratingsCard.yourRatingLabel
    : voice.ratingsCard.communityRatingLabel;
  // Display form (#1430): with no press intent (the signed-out
  // guest form is display-only) the star row still needs an
  // accessible name — a rated row announces which rating it is and
  // its value, and the collapsed unrated star announces that the
  // recipe has no ratings yet, instead of exposing an unnamed
  // star icon over the hero photo.
  // Each rated branch reads its own rating variable, so the
  // hasPersonal / hasCommunity aliased conditions narrow the
  // rating to a number with no assertion needed.
  const displayLabel = hasPersonal
    ? `${voice.ratingsCard.yourRatingLabel}, ${voice.starRatingInput.ratedLabel(personalRating)}`
    : hasCommunity
      ? `${voice.ratingsCard.communityRatingLabel}, ${voice.starRatingInput.ratedLabel(communityRating)}`
      : voice.ratingsCard.noCommunityRatingsLabel;
  return onPress ? (
    <RatingStars
      size={shownSize}
      rating={shownRating}
      outlined
      accessibilityLabel={label}
      onPress={onPress}
    />
  ) : (
    <RatingStars
      size={shownSize}
      rating={shownRating}
      outlined
      collapseWhenUnrated
      accessibilityLabel={displayLabel}
    />
  );
};

/**
 * The overview header block — ONE implementation for both forms (#1013): hero
 * image, the metadata pill, the serif display title, the description, and the
 * attribution line (#945: a TextLink when the source carries an href, plain
 * muted text otherwise). The forms differ only in the pill's parts, which
 * arrive as the `meta` prop: the owner form composes category + total time +
 * "Serves N" from its overview view-model, the guest form composes the voice
 * object's servings / prep / cook labels with its values (the retired
 */

/*
 * RecipeOverviewPanel's composition). The section carries no padding — each
 * form's shell insets it (the owner panels' own `l` inset; the guest
 * ScrollShell's inset column).
 */
const OverviewSection: FC<{
  imageUrl: string | null | undefined;
  isImagePending: boolean | undefined;
  imageAspectRatio: number | undefined;
  title: string;
  description: string | null | undefined;
  attribution: RecipeDetailPageAttribution | null | undefined;
  ratings: RecipeDetailPageRatings | null | undefined;
  meta:
    | {
        kind: 'owner';
        servingsLabel: string;
        categoryLabel: string | undefined;
        totalTimeLabel: string | undefined;
      }
    | {
        kind: 'guest';
        servingsLabel: string;
        prepTimeLabel: string | undefined;
        cookTimeLabel: string | undefined;
      };
}> = ({
  imageUrl,
  isImagePending,
  imageAspectRatio,
  title,
  description,
  attribution,
  ratings,
  meta,
}) => {
  const voice = useVoice();
  const parts =
    meta.kind === 'owner'
      ? [
          meta.categoryLabel,
          meta.totalTimeLabel,
          meta.servingsLabel ? `Serves ${meta.servingsLabel}` : undefined,
        ]
      : [
          `${voice.recipeOverviewPanel.servingsLabel} ${meta.servingsLabel}`,
          meta.prepTimeLabel
            ? `${voice.recipeOverviewPanel.prepLabel} ${meta.prepTimeLabel}`
            : undefined,
          meta.cookTimeLabel
            ? `${voice.recipeOverviewPanel.cookLabel} ${meta.cookTimeLabel}`
            : undefined,
        ];

  // The host-supplied hero aspect (#1068): a positive finite
  // number is the host's declared ratio for this slot; anything
  // else is unsupplied. The pending skeleton and the arrived
  // image's frame both consume this one value, so the two
  // states hold the identical box.
  const hostAspect =
    imageAspectRatio !== undefined &&
    Number.isFinite(imageAspectRatio) &&
    imageAspectRatio > 0
      ? imageAspectRatio
      : undefined;

  return (
    <Col gap="l">
      {imageUrl ? (
        <PositionedOverlay
          overlay={ratings ? <HeroRatingsOverlay ratings={ratings} /> : null}
        >
          <Thumbnail
            variant="hero"
            src={imageUrl}
            {...(hostAspect === undefined ? {} : {aspectRatio: hostAspect})}
          />
        </PositionedOverlay>
      ) : isImagePending ? (
        // Pending hero (#1068): the skeleton bone occupies the
        // hero box at the host-supplied ratio — or, with no
        // ratio supplied, the hero frame's existing fallback
        // shape (the same 4:3 the loading skeleton's hero bone
        // and Thumbnail's unmeasured frame hold, #721).
        <BoxSkeleton aspectRatio={hostAspect ?? 4 / 3} />
      ) : null}
      <MetadataBadge parts={parts} />
      <Text variant="display">{title}</Text>
      {description ? <Text variant="body">{description}</Text> : null}
      {attribution ? (
        attribution.href ? (
          <TextLink
            href={attribution.href}
            fontSize={tokens.typography.fontSize.sm}
          >
            {attribution.label}
          </TextLink>
        ) : (
          <Text
            variant="body"
            fontSize={tokens.typography.fontSize.sm}
            color={tokens.colors.gray.gray7}
          >
            {attribution.label}
          </Text>
        )
      ) : null}
    </Col>
  );
};

/**
 * The cooking-tip lines (#721 / #918 / #939): each tip as its own centered
 * italic line in the muted-green accent ink. One implementation for both forms
 * (#1013) — the forms differ only in placement, which the compositions own: the
 * owner form renders them under Start Cooking (StartCookingPanel), the guest
 * form renders them last (#974).
 */
const CookingTipLines: FC<{labels: string[] | undefined}> = ({labels}) => {
  return (
    <>
      {(labels ?? []).map((tip, index) => (
        <CenteredText
          key={`${tip}-${index}`}
          variant="hint"
          fontStyle="italic"
          color="$accent"
        >
          {tip}
        </CenteredText>
      ))}
    </>
  );
};

/**
 * The Start Cooking block (#721 fidelity round, Stephen's ruling): the in-image
 * flow ends with the Start Cooking pill — fully rounded, burnt orange (the
 * theme primary sampled at #B13F13), full width — and the tip line centered
 * underneath it, italic in the muted-green accent ink. Everything that is not
 * in the visual direction image renders below this block (see DetailsPanel).
 */
const StartCookingPanel: FC<{
  overview: RecipeDetailPageOverviewProps;
}> = ({
  overview,
}) => {
  const {cookingHref, cookingTipLabels} = overview;
  return (
    <Col
      gap="l"
      p="l"
    >
      <ButtonRow>
        <Button
          variant="primary"
          grow
          borderRadius={tokens.radii.full}
          href={cookingHref}
        >
          {pageCopy.startCookingLabel}
        </Button>
      </ButtonRow>
      <CookingTipLines labels={cookingTipLabels} />
    </Col>
  );
};

/**
 * The servings stepper and scale selector (#73) — the content of the servings &
 * scale bottom sheet (#1067): the controls STACKED VERTICALLY, the servings row
 * first (Feather circled −/+ icons around the editable numeric input — bold,
 * with no background or border in that treatment — so a batch of any size is
 * directly typeable), then the scale row (the page-local ScaleSelector: the
 * ½×/1×/2× presets, the dynamic factor button, and the circled + increment).
 * Changes report through the ingredients props as before, so ingredient
 * quantities update live behind the sheet; directions text is never rewritten.
 */
const ServingsScaleControls: FC<{
  view: RecipeDetailPageIngredientsProps;
}> = ({
  view,
}) => {
  return (
    <>
      <NumberStepper
        label="Servings"
        value={view.servings}
        min={1}
        onChange={view.onServingsChange}
        editable
        circledOutlineButtons
      />
      <ScaleSelector view={view} />
    </>
  );
};

/**
 * The scale row (Stephen's PR #1071 review, 2026-12-06): the ½×/1×/2× presets,
 * a DYNAMIC button, and a circled + button like the servings stepper's. There
 * is no Custom option: the dynamic button replaces the old 3× preset — it shows
 * the current factor and is selected whenever the factor is not exactly a
 * preset (8 servings of a 4-serving recipe scaled to 32 shows "4×" selected);
 * pressing it re-applies the factor it shows. The + button increments servings
 * by the recipe's base amount, so the factor rises by one (the "4×" above
 */

/*
 * becomes "5×"). The dynamic button's resting factor starts at 3× — the preset
 * it replaces — and follows every non-preset factor the sheet sees. This
 * composition is page-local: the shared PresetValueSelector keeps its
 * preset-or-custom shape for its other consumers.
 */
const ScaleSelector: FC<{view: RecipeDetailPageIngredientsProps}> = ({view}) => {
  const factor = Number(view.scaleValue);
  const isPreset = PRESET_SCALE_FACTORS.some(
    preset => Math.abs(factor - preset) < 0.0001,
  );
  const [restingFactor, setRestingFactor] = useState(3);
  if (
    !isPreset &&
    Number.isFinite(factor) &&
    factor > 0 &&
    Math.abs(factor - restingFactor) > 0.0001
  ) {
    setRestingFactor(factor);
  }
  const dynamicFactor = isPreset ? restingFactor : factor;
  const baseServings =
    Number.isFinite(factor) && factor > 0
      ? Math.max(1, Math.round(view.servings / factor))
      : view.servings;
  return (
    <Col gap="xs">
      <Row
        middle
        gap="s"
      >
        <Row>
          <Text
            fontSize={tokens.typography.fontSize.sm}
            fontWeight={tokens.typography.fontWeight.medium}
            color={tokens.colors.gray.gray8}
          >
            {pageCopy.scaleLabel}
          </Text>
        </Row>
        <Row
          grow
          shrink
          gap="s"
          flexBasis={0}
        >
          {SCALE_OPTIONS.map(option => (
            <Button
              key={option.value}
              variant="secondary"
              size="sm"
              grow
              flexBasis={0}
              flexShrink={1}
              selected={Math.abs(factor - Number(option.value)) < 0.0001}
              onPress={() => {
                view.onScaleChange(option.value);
              }}
            >
              {option.label}
            </Button>
          ))}
          <Button
            variant="secondary"
            size="sm"
            grow
            flexBasis={0}
            flexShrink={1}
            selected={!isPreset}
            accessibilityLabel={`Scale ${formatScaleFactor(dynamicFactor)}`}
            onPress={() => {
              view.onScaleChange(String(dynamicFactor));
            }}
          >
            {formatScaleFactor(dynamicFactor)}
          </Button>
        </Row>
        <CircledStepButton
          direction="increase"
          disabled={false}
          accessibilityLabel="Increase scale"
          onPress={() => {
            view.onServingsChange(view.servings + baseServings);
          }}
        />
      </Row>
    </Col>
  );
};

/**
 * The servings badge and its bottom sheet (#1067) — ONE implementation for both
 * forms: the page flow carries only the badge ("N servings", at the right of
 * the Ingredients heading); pressing it opens the BottomSheet holding the
 * servings / scale controls. The badge is the DS Badge in its pressable form
 * (Stephen's PR #1071 review, 2026-12-05: the clickable servings control is a
 * badge, not a Button — the DS has no separate ButtonBadge component; Badge's
 * `onPress` form is its clickable form). The sheet's open state is ephemeral
 */

/*
 * view state held here; the servings and scale values themselves stay
 * host-owned through the ingredients props. The sheet carries no Done button
 * (Stephen's PR #1071 review, 2026-12-06): the scrimmed overlay, a swipe down,
 * or Escape dismisses it, returning focus to the badge.
 */
const ServingsScaleSheet: FC<{view: RecipeDetailPageIngredientsProps}> = ({view}) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Badge
        tone="info"
        accessibilityLabel={`Servings and scale, currently ${view.servings} servings`}
        onPress={() => {
          setOpen(true);
        }}
      >
        {pageCopy.servingsLabel(view.servings)}
      </Badge>
      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        title={pageCopy.servingsSheetTitle}
      >
        <ServingsScaleControls view={view} />
      </BottomSheet>
    </>
  );
};

/**
 * The substitutions block — ONE implementation for both forms (#1013): the
 * in-flight line while the lookup runs, then the SuggestionPanel of
 * per-ingredient suggestions. Placement is the compositions' (owner: details
 * panel; guest: inside the ingredients section, after the controls).
 */
const SubstitutionsBlock: FC<{view: RecipeDetailPageIngredientsProps}> = ({view}) => {
  return (
    <>
      {view.loadingSubstitutions ? (
        <Text variant="hint">{pageCopy.findingSubstitutionsLabel}</Text>
      ) : null}
      {view.substitutions && view.substitutions.length > 0 ? (
        <SuggestionPanel
          title={pageCopy.substitutionsTitle}
          entries={view.substitutions.map(sub => ({
            id: sub.ingredient,
            label: sub.ingredient,
            detail: sub.suggestions,
          }))}
        />
      ) : null}
    </>
  );
};

/**
 * Everything below Start Cooking (#721 fidelity round, Stephen's ruling:
 * anything not in the visual direction image moves below the Start Cooking
 * button): the print/share/edit/delete and tweak action rows, the substitutions
 * panel, and the overview's remaining sections (sharing, tags, comments) in
 * their established order.
 */
const DetailsPanel: FC<{
  overview: RecipeDetailPageOverviewProps;
  ingredients: RecipeDetailPageIngredientsProps;
}> = ({
  overview,
  ingredients: view,
}) => {
  const {
    actionMessage,
    onPrintPress,
    onSharePress,
    editHref,
    editDraftHref,
    onCreateDraftPress,
    onDeletePress,
    lifecycle,
    tags,
    sharing,
    comments: commentsData,
  } = overview;

  // The print and share buttons name the icons module's "print" /
  // "share" glyphs (#187, reworked after #217; by name since #438
  // Part 4) through Button's icon slot: the official Feather
  // printer / share glyphs, inked in the button's label color at
  // its standard glyph size — not the "🖨" emoji and "↗" text glyph
  // the page originally used, which render in full color at
  // font-dependent sizes. Do not reintroduce text glyphs or
  // hand-drawn icons for these: icons come from src/icons (see
  // that module's header).
  const showLifecycle = lifecycle !== null && lifecycle !== undefined;
  // The sections render from their data props (#438 Part 3).
  const sharingControls = sharing ? <RecipeSharingView {...sharing} /> : null;
  // Comments render only when the recipe has them (#1067).
  const comments =
    commentsData && commentsData.comments.length > 0 ? (
      <RecipeCommentsView {...commentsData} />
    ) : null;
  // The secondary action row renders only when at least one of
  // its actions applies — Start Cooking has its own panel now
  // (#721), so this row can legitimately be empty.
  const hasSecondaryActions =
    onPrintPress !== undefined ||
    onSharePress !== undefined ||
    editHref !== undefined ||
    editDraftHref !== undefined ||
    onCreateDraftPress !== undefined ||
    onDeletePress !== undefined;

  const createDraftButton = onCreateDraftPress ? (
            <Button
              variant="secondary"
              size="sm"
              onPress={onCreateDraftPress}
            >
              {pageCopy.editDraftLabel}
            </Button>
  ) : null;

  return (
    <Col
      gap="l"
      p="l"
    >
      {hasSecondaryActions ? (
        <ButtonRow>
          {onPrintPress ? (
            <Button
              variant="secondary"
              size="md"
              icon="print"
              accessibilityLabel="Print recipe"
              onPress={onPrintPress}
            />
          ) : null}
          {onSharePress ? (
            <Button
              variant="secondary"
              size="md"
              icon="share"
              accessibilityLabel="Share recipe"
              onPress={onSharePress}
            />
          ) : null}
          {editHref ? (
            <Button
              variant="secondary"
              size="sm"
              href={editHref}
            >
              {pageCopy.editLabel}
            </Button>
          ) : null}
          {editDraftHref ? (
            <Button
              variant="secondary"
              size="sm"
              href={editDraftHref}
            >
              {pageCopy.editDraftLabel}
            </Button>
          ) : createDraftButton}
          {onDeletePress ? (
            <Button
              variant="danger"
              size="sm"
              onPress={onDeletePress}
            >
              {pageCopy.deleteLabel}
            </Button>
          ) : null}
        </ButtonRow>
      ) : null}
      {/* StatusMessage renders unconditionally (#318): its polite
          live region must be mounted before the message changes
          for the change to announce, so there is no conditional
          block here — the component renders its empty region when
          there is no message. */}
      <StatusMessage message={actionMessage} />
      {showLifecycle ? (
        <LifecycleSection
          lifecycle={lifecycle}
          onTweakManuallyPress={overview.onTweakManuallyPress}
          tweakAiHref={overview.tweakAiHref}
        />
      ) : null}
      <SubstitutionsBlock view={view} />
      {sharingControls}
      {tags.length > 0 ? <TagList tags={tags} /> : null}
      {comments}
    </Col>
  );
};

// ---------------------------------------------------------------------------
// Ingredients section.
// ---------------------------------------------------------------------------

/**
 * A component-reference row (#1234, for eciperay #1063): the servings-anchored
 * label as a TextLink when the host supplies `componentHref`, and as plain text
 * when the component is unavailable (no href — an unavailable component must
 * not render a dead link). When the host supplies child lines, a Show/Hide
 * ingredients toggle follows the label in focus order and expands a preview
 * region of those lines directly under the row; the toggle's accessible name
 * names the component, and the region renders only while expanded. The expanded
 */

/*
 * state is ephemeral view state, held here like the servings sheet's open
 * state.
 */
const RecipeReferenceRow: FC<{
  ingredient: RecipeDetailPageIngredient;
}> = ({
  ingredient,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const children = ingredient.componentChildren ?? [];
  const hasPreview = children.length > 0;
  return (
    <Col>
      <Row
        middle
        gap="m"
        borderBottomWidth={1}
        borderBottomColor={tokens.colors.gray.gray2}
        py="m"
      >
        {ingredient.componentHref ? (
          <TextLink href={ingredient.componentHref}>
            {ingredient.label}
          </TextLink>
        ) : (
          <Text flex={1}>{ingredient.label}</Text>
        )}
        {hasPreview ? (
          <Button
            ghost
            size="sm"
            accessibilityLabel={`${isExpanded ? 'Hide' : 'Show'} ingredients for ${ingredient.label}`}
            onPress={() => {
              setIsExpanded(current => !current);
            }}
          >
            {isExpanded ? 'Hide ingredients' : 'Show ingredients'}
          </Button>
        ) : null}
      </Row>
      {isExpanded && hasPreview ? (
        <Col
          gap="s"
          py="m"
        >
          {children.map(child => (
            <Text key={child.id}>{child.label}</Text>
          ))}
        </Col>
      ) : null}
    </Col>
  );
};

/**
 * The ingredients section — ONE implementation for both forms (#1013): the
 * pressable MarkableRow rows (missing marking, optional note) and the
 * missing-ingredients hint. The guest form additionally renders the
 * substitutions block inside the section, below the rows (#974 —
 * `withSubstitutions`); the owner form renders it in its details panel below
 * Start Cooking (#721). The servings/scale controls are NOT here (#1067): they
 * live in the bottom sheet the Ingredients heading's pill opens
 */

/*
 * (ServingsScaleSheet), in both forms. The section takes no heading or padding
 * — each form's composition supplies them.
 */

const IngredientRow: FC<{
  view: RecipeDetailPageIngredientsProps;
  ingredient: RecipeDetailPageIngredientsProps['ingredients'][number];
}> = ({
  view,
  ingredient,
}) => {
  if (ingredient.kind === 'heading') {
    return <Text variant="strong">{ingredient.label}</Text>;
  }
  if (ingredient.kind === 'recipe') {
    return <RecipeReferenceRow ingredient={ingredient} />;
  }
  const trailingNote = ingredientTrailingNote(ingredient);
  return (
    <MarkableRow
      label={ingredient.label}
      isMarked={ingredient.isMissing ?? false}
      {...(trailingNote ? {trailingNote} : {})}
      {...(view.onIngredientPress
        ? {
            onPress: () => {
              view.onIngredientPress?.(ingredient.id);
            },
          }
        : {})}
    />
  );
};

/**
 * An ingredient row's trailing note (#1248): the host's `trailingNote` and the
 * optional marker share MarkableRow's one trailing slot, so the two join into a
 * single muted string; either alone renders as itself, and a row with neither
 * carries no note.
 */
function ingredientTrailingNote(
  ingredient: RecipeDetailPageIngredient,
): string | undefined {
  if (ingredient.trailingNote && ingredient.isOptional) {
    return `${ingredient.trailingNote} · optional`;
  }
  return (
    ingredient.trailingNote ?? (ingredient.isOptional ? 'optional' : undefined)
  );
}

const IngredientsSection: FC<{
  ingredients: RecipeDetailPageIngredientsProps;
  withSubstitutions?: boolean;
}> = ({
  ingredients: view,
  withSubstitutions = false,
}) => {
  const hasMissing = view.ingredients.some(ingredient => ingredient.isMissing);
  return (
    <Col gap="l">
      <Col>
        {view.ingredients.map(ingredient => (
          <IngredientRow
            key={ingredient.id}
            view={view}
            ingredient={ingredient}
          />
        ))}
      </Col>
      {hasMissing ? (
        <Text variant="hint">{MISSING_INGREDIENTS_HINT}</Text>
      ) : null}
      {withSubstitutions ? <SubstitutionsBlock view={view} /> : null}
    </Col>
  );
};

// ---------------------------------------------------------------------------
// Instructions section. The active step is ephemeral view state,
// held by StepList exactly as the app's tab held it (useState,
// first step active by default).
// ---------------------------------------------------------------------------

const InstructionGroupCol: FC<{
  heading: RecipeDetailPageInstruction | null;
  steps: {id: string; label: string; body: string; number: number; title: string | null}[];
}> = ({
  heading,
  steps,
}) => {
  return (
    <Col gap="s">
      {heading ? <Text variant="strong">{heading.body}</Text> : null}
      {steps.length > 0 ? (
        <StepList
          presentation="numeral"
          steps={steps}
        />
      ) : null}
    </Col>
  );
};

/**
 * The instructions section — ONE implementation for both forms (#1013): the
 * shared StepList in the numeral presentation (#721 / #974 — the flat numeral
 * rows; this single wiring is what makes the #974 guest-steps gap impossible:
 * there is no second section left to forget the presentation on), fed the
 * instruction list sorted by step number with each step's "Step N" label
 * composed here — labels are caller-voiced copy (#747). The section takes no
 * heading or padding — each form's composition supplies them.
 */
const InstructionsSection: FC<{
  instructions: RecipeDetailPageInstruction[];
}> = ({
  instructions,
}) => {
  const sorted = [...instructions].sort((a, b) => a.stepNumber - b.stepNumber);
  // Grouped instructions (#1081): heading rows render as a
  // section heading above each run of steps. Display
  // numbering counts STEP rows only — a heading never
  // consumes a number — and is continuous across sections
  // (Stephen's answers on eciperay #896, 2026-12-06), so the
  // host-supplied stepNumber (a storage slot that headings
  // also occupy) is NOT the display number; the counter here
  // is. A step's title composes into its StepList label and
  // rides as the step's title.
  const groups: {
    heading: RecipeDetailPageInstruction | null;
    steps: RecipeDetailPageInstruction[];
  }[] = [];
  for (const entry of sorted) {
    if (entry.kind === 'heading') {
      groups.push({heading: entry, steps: []});
    } else {
      if (groups.length === 0) groups.push({heading: null, steps: []});
      groups.at(-1)?.steps.push(entry);
    }
  }
  let stepCounter = 0;
  return (
    <Col gap="l">
      {groups.map(group => {
        const steps = group.steps.map(step => {
          stepCounter += 1;
          const displayNumber = stepCounter;
          return {
            id: step.id,
            label: step.title
              ? `Step ${displayNumber}: ${step.title}`
              : `Step ${displayNumber}`,
            body: step.body,
            number: displayNumber,
            title: step.title ?? null,
          };
        });
        return (
          <InstructionGroupCol
            key={group.heading?.id ?? 'ungrouped'}
            heading={group.heading}
            steps={steps}
          />
        );
      })}
    </Col>
  );
};

// ---------------------------------------------------------------------------
// History section (version rows + cook logs + the form slot).
// ---------------------------------------------------------------------------

// The dummy skeleton cards for the loading cook history (#278):
// exactly 3, from a frozen module-level constant — never
// generated per render (the CheckboxSelectList convention).
const LOADING_COOK_LOG_KEYS = ['loading-1', 'loading-2', 'loading-3'] as const;

const VersionHistoryRow: FC<{
  version: RecipeDetailPageVersionHistoryProps['versions'][number];
  versionHistory: RecipeDetailPageVersionHistoryProps;
}> = ({
  version,
  versionHistory,
}) => {
  const detail = version.changeSummary ?? version.dateLabel ?? null;
  const label = detail
    ? `v${version.versionNumber} — ${detail}`
    : `v${version.versionNumber}`;
  return (
    <Col gap="s">
      <Text variant="body">{label}</Text>
      {version.isCurrent ? (
        <Badge tone="success">{pageCopy.currentLabel}</Badge>
      ) : versionHistory.onRestoreVersionPress ? (
        <ButtonRow>
          <Button
            variant="secondary"
            size="sm"
            disabled={versionHistory.isRestorePending ?? false}
            accessibilityLabel={`Restore version ${version.versionNumber}`}
            onPress={() => {
              versionHistory.onRestoreVersionPress?.(version.id);
            }}
          >
            {pageCopy.restoreLabel}
          </Button>
        </ButtonRow>
      ) : null}
    </Col>
  );
};

/**
 * The version rows of the history section (#936): one row per version, newest
 * first — "v<versionNumber>" plus the edit name (`changeSummary`), falling back
 * to the version's date label, then to the bare version label. The current
 * version is marked with a Current badge and carries no action; every
 * non-current row carries a Restore button when the host supplies
 * `onRestoreVersionPress` (its absence is the read-only form: rows render
 * without actions). Pressing Restore reports the version id — the host opens
 * `restoreConfirmation` and restores from its `onConfirm`.
 */
const VersionHistoryRows: FC<{
  versionHistory: RecipeDetailPageVersionHistoryProps;
}> = ({
  versionHistory,
}) => {
  const sorted = [...versionHistory.versions].sort(
    (a, b) => b.versionNumber - a.versionNumber,
  );
  if (sorted.length === 0) return null;
  return (
    <>
      {sorted.map(version => (
        <VersionHistoryRow
          key={version.id}
          version={version}
          versionHistory={versionHistory}
        />
      ))}
    </>
  );
};

/**
 * The loaded cook-log card's delete props (#1016 coverage
 * restructure): the handler is captured as a plain value, so
 * the press callback calls it directly — the previous inline
 * form's `?.` call carried a branch that could never be taken
 * (the props only exist when the handler does).
 */
const cookLogDeleteProps = (
  onDeleteCookLogPress: (logId: string) => void,
  logId: string,
  deleteAccessibilityLabel: string,
): {onDeletePress: () => void; deleteAccessibilityLabel: string} => ({
  onDeletePress: () => {
    onDeleteCookLogPress(logId);
  },
  deleteAccessibilityLabel,
});

const HistoryPanel: FC<{
  history: RecipeDetailPageHistoryProps;
  versionHistory: RecipeDetailPageVersionHistoryProps | null | undefined;
}> = ({
  history,
  versionHistory,
}) => {
  if (history.loading) {
    // Loading (#278, tranche 4): the heading stays and the
    // entries render as exactly 3 dummy LogEntryCards in their
    // loading state (date, rating, and notes bones). No Delete
    // action on the skeleton cards (#1016 coverage restructure,
    // Stephen 2026-12-24): the inert noop handler the copied DS
    // code carried was untestable by construction, so the
    // skeleton simply omits the action the loaded cards render.
    return (
      <Col
        gap="l"
        p="l"
      >
        <SectionHeading>{pageCopy.historyHeading}</SectionHeading>
        {LOADING_COOK_LOG_KEYS.map(key => (
          <LogEntryCard
            key={key}
            dateLabel="Cook log"
            starRating={5}
            notes="Cook log notes"
            loading
          />
        ))}
      </Col>
    );
  }

  // The form renders from data while the host has it open;
  // its presence replaces the button (#687). The form is keyed
  // to the current version: RatingForm keeps its draft in
  // local state, so a current-version change remounts it — a
  // draft entered for one version can never be submitted
  // through another version's onSubmit (CodeRabbit review
  // on #691, carried from the removed selectedVersionId key).
  const currentVersionId =
    versionHistory?.versions.find(version => version.isCurrent)?.id ??
    'current';
  const form = history.cookLogForm ? (
    <RatingForm
      key={currentVersionId}
      variant="light"
      onSubmit={history.cookLogForm.onSubmit}
      onSkip={history.cookLogForm.onSkip}
      isPending={history.cookLogForm.isPending}
      title={history.cookLogForm.title}
      notesPlaceholder={history.cookLogForm.notesPlaceholder}
      secondaryLabel={history.cookLogForm.secondaryLabel}
    />
  ) : null;

  return (
    <Col
      gap="l"
      p="l"
    >
      <SectionHeading>{pageCopy.historyHeading}</SectionHeading>
      {versionHistory ? (
        <VersionHistoryRows versionHistory={versionHistory} />
      ) : null}
      {form ??
        (history.onLogCookPress ? (
          <ButtonRow>
            <Button
              variant="primary"
              size="sm"
              onPress={history.onLogCookPress}
            >
              {pageCopy.logCookLabel}
            </Button>
          </ButtonRow>
        ) : null)}
      {history.cookLogs.length === 0 ? (
        <Text variant="hint">{COOK_LOG_EMPTY_MESSAGE}</Text>
      ) : (
        history.cookLogs.map((log, index) => {
          const deleteProps = history.onDeleteCookLogPress
            ? cookLogDeleteProps(history.onDeleteCookLogPress, log.id, `Delete cook log ${index + 1} from ${log.dateLabel}`)
            : {};
          return (
            <LogEntryCard
              key={log.id}
              dateLabel={log.dateLabel}
              {...(log.starRating ? {starRating: log.starRating} : {})}
              {...(log.notes ? {notes: log.notes} : {})}
              {...deleteProps}
            />
          );
        })
      )}
    </Col>
  );
};

// ---------------------------------------------------------------------------
// Form discrimination (#757).
// ---------------------------------------------------------------------------

/**
 * The guest-form discriminant: the ready union's guest member is the one whose
 * viewer is a signed-in or signed-out guest (the owner member's viewer is
 * "owner" or absent). A guard function because the optional owner discriminant
 * defeats inline negative narrowing.
 */
function isGuestReadyProps(
  props: RecipeDetailPageReadyProps,
): props is RecipeDetailPageGuestReadyProps {
  return props.viewer === 'signedIn' || props.viewer === 'signedOut';
}

// ---------------------------------------------------------------------------
// The page.
// ---------------------------------------------------------------------------

/**
 * Full-page recipe detail view: all sections in a single scroll region (#71 —
 * no tabs), in the #721 fidelity round's order (the visual direction's in-image
 * flow first, everything else below Start Cooking). The guest form renders its
 * sections in one ScrollShell inside the main landmark, and the two
 * whole-screen message states (notFound / unavailable) render the shared
 * MessageCard inside the landmark — every state renders its own BigFooter
 * through BigFooterShell. Controlled — see the file header for the contract,
 * the slot design, and the layout decisions.
 */
export const RecipeDetailPage: FC<RecipeDetailPageProps> = props => {
  if (props.state === 'loading') {
    // Loading (#278, tranche 4): the skeleton composition in
    // the header's States note — the ready layout's sections
    // in order, every content region skeletonized inside the
    // loading scope, no real recipe content.
    return (
      <BigFooterShell
        footer={props.footer}
        scrollMode="content"
      >
        <LoadingScope active>
          <RecipeDetailFrame>
            <Toolbar>
              <BoxSkeleton
                width={96}
                height={24}
              />
              <BoxSkeleton
                width={180}
                height={40}
              />
            </Toolbar>
            <ScrollRegion>
              <Col
                gap="l"
                p="l"
              >
                <BoxSkeleton aspectRatio={4 / 3} />
                <TextSkeleton
                  size="2xl"
                  lines={1}
                />
                <TextSkeleton
                  size="md"
                  lines={3}
                />
                <SkeletonBone
                  width={200}
                  height={14 + tokens.spacing[1] * 2 + 2}
                  borderRadius={tokens.radii.full}
                />
              </Col>
              <Col
                gap="l"
                p="l"
              >
                <SectionHeading>{pageCopy.ingredientsHeading}</SectionHeading>
                <TextSkeleton
                  size="md"
                  lines={4}
                />
              </Col>
              <Col
                gap="l"
                p="l"
              >
                <SectionHeading>{pageCopy.instructionsHeading}</SectionHeading>
                <BoxSkeleton height={96} />
                <BoxSkeleton height={96} />
              </Col>
              <Col
                gap="l"
                p="l"
              >
                <SectionHeading>{pageCopy.historyHeading}</SectionHeading>
                <TextSkeleton
                  size="md"
                  lines={3}
                />
              </Col>
              <Col
                gap="l"
                p="l"
              >
                <SectionHeading>{pageCopy.nutritionHeading}</SectionHeading>
                <TextSkeleton
                  size="md"
                  lines={3}
                />
              </Col>
            </ScrollRegion>
          </RecipeDetailFrame>
        </LoadingScope>
      </BigFooterShell>
    );
  }

  if (props.state === 'notFound') {
    return (
      <BigFooterShell
        footer={props.footer}
        scrollMode="content"
      >
        <MainLandmark>
          <MessageCard
            title={NOT_FOUND_TITLE}
            message={NOT_FOUND_MESSAGE}
          />
        </MainLandmark>
      </BigFooterShell>
    );
  }

  if (props.state === 'unavailable') {
    return (
      <BigFooterShell
        footer={props.footer}
        scrollMode="content"
      >
        <MainLandmark>
          <MessageCard
            title={UNAVAILABLE_TITLE}
            message={UNAVAILABLE_MESSAGE}
          />
        </MainLandmark>
      </BigFooterShell>
    );
  }

  if (isGuestReadyProps(props)) {
    // Guest form (#757): the public surface's ready composition
    // in a single scroll (no tabs — overview, ingredients,
    // instructions, engagement), inside the page's main
    // landmark (#366/#473), at the standard 1200px page measure
    // (#974 — ScrollShell's "page" measure replaces the 768px
    // legacy cap). The #974 reevaluation composition: NO CTA

    // card anywhere (Stephen removed it altogether), the tag
    // row below the instructions (owner parity), the numeral
    // instructions presentation, the ratings as a hero overlay
    // and the servings badge at the Ingredients heading (#1067),
    // and the cooking-tip lines last — so the first screen is
    // the photo, the meta pill, the title, and the first
    // ingredients, the visual direction's composition.
    const {ratings, comments: commentsData} = props;
    // Comments render only when the recipe has them (#1067).
    const comments =
      commentsData && commentsData.comments.length > 0 ? (
        <RecipeCommentsView {...commentsData} />
      ) : null;

    return (
      <BigFooterShell
        footer={props.footer}
        scrollMode="content"
      >
        <MainLandmark>
          <ScrollShell measure="page">
            <OverviewSection
              imageUrl={props.overview.imageUrl}
              isImagePending={props.overview.isImagePending}
              imageAspectRatio={props.overview.imageAspectRatio}
              title={props.overview.title}
              description={props.overview.description}
              attribution={props.overview.attribution}
              ratings={ratings}
              meta={{
                kind: 'guest',
                servingsLabel: props.overview.servingsLabel,
                prepTimeLabel: props.overview.prepTimeLabel,
                cookTimeLabel: props.overview.cookTimeLabel,
              }}
            />
            <Row
              middle
              between
              gap="m"
            >
              <SectionHeading>{pageCopy.ingredientsHeading}</SectionHeading>
              <ServingsScaleSheet view={props.ingredients} />
            </Row>
            <IngredientsSection
              ingredients={props.ingredients}
              withSubstitutions
            />
            <SectionHeading>{pageCopy.instructionsHeading}</SectionHeading>
            <InstructionsSection
              instructions={props.instructions.instructions}
            />
            {props.overview.tags.length > 0 ? (
              <TagList tags={props.overview.tags} />
            ) : null}
            {comments}
            {/* The guest form's tip lines render last (#974),
                through the shared CookingTipLines (#1013). */}
            <CookingTipLines labels={props.overview.cookingTipLabels} />
          </ScrollShell>
        </MainLandmark>
      </BigFooterShell>
    );
  }

  return (
    <BigFooterShell
      footer={props.footer}
      scrollMode="content"
    >
      <RecipeDetailFrame>
        <ScrollRegion>
          <RecipeWarningsAlert warnings={props.warnings} />
          <Col
            gap="l"
            p="l"
          >
            <OverviewSection
              imageUrl={props.overview.imageUrl}
              isImagePending={props.overview.isImagePending}
              imageAspectRatio={props.overview.imageAspectRatio}
              title={props.overview.title}
              description={props.overview.description}
              attribution={props.overview.attribution}
              ratings={props.overview.ratings}
              meta={{
                kind: 'owner',
                servingsLabel: props.overview.servingsLabel,
                categoryLabel: props.overview.categoryLabel,
                totalTimeLabel: props.overview.totalTimeLabel,
              }}
            />
          </Col>
          <Col
            gap="l"
            p="l"
          >
            <Row
              middle
              between
              gap="m"
            >
              <SectionHeading icon="list">{pageCopy.ingredientsHeading}</SectionHeading>
              <ServingsScaleSheet view={props.ingredients} />
            </Row>
            <IngredientsSection ingredients={props.ingredients} />
          </Col>
          <Col
            gap="l"
            p="l"
          >
            <SectionHeading>{pageCopy.instructionsHeading}</SectionHeading>
            <InstructionsSection
              instructions={props.instructions.instructions}
            />
          </Col>
          <StartCookingPanel overview={props.overview} />
          <DetailsPanel
            overview={props.overview}
            ingredients={props.ingredients}
          />
          <HistoryPanel
            history={props.history}
            versionHistory={props.versionHistory}
          />
          {/* The section headings render inside their panels as the
            panel Col's first block (the canonical SectionHeading
            carries no padding of its own — the panel's inset is
            the heading's). NutritionPanel is a bare widget, so its
            section stack is composed here. */}
          <Col
            gap="l"
            p="l"
          >
            <SectionHeading>{pageCopy.nutritionHeading}</SectionHeading>
            <NutritionPanel nutrition={props.nutrition} />
          </Col>
        </ScrollRegion>
      </RecipeDetailFrame>
      {props.recipeDeleteConfirmation ? (
        <ConfirmActionView {...props.recipeDeleteConfirmation} />
      ) : null}
      {props.cookLogDeleteConfirmation ? (
        <ConfirmActionView {...props.cookLogDeleteConfirmation} />
      ) : null}
      {props.restoreConfirmation ? (
        <ConfirmActionView {...props.restoreConfirmation} />
      ) : null}
      {props.nutritionNotice ? (
        <ConfirmActionView {...props.nutritionNotice} />
      ) : null}
    </BigFooterShell>
  );
};
