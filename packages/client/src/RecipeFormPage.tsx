/* eslint-disable max-lines -- single cohesive page form whose fields share one form state; splitting it would fragment the form definition (#902 T4) */
import {BigFooterShell, type BigFooterData, type BigFooterShellHeader} from '@spudly/ui/widgets/content/BigFooter';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {Badge} from '@spudly/ui/widgets/data/Badge';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {ButtonRow} from '@spudly/ui/widgets/actions/ButtonRow';
import {ChangedListBanner} from '@spudly/ui/widgets/feedback/ChangedListBanner';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {EqualColumns} from '@spudly/ui/widgets/form/EqualColumns';
import {LabeledField} from '@spudly/ui/widgets/form/LabeledField';
import {LabeledGroup} from '@spudly/ui/widgets/form/LabeledGroup';
import {ScrollRegion} from '@spudly/ui/widgets/layout/ScrollRegion';
import {TagList} from '@spudly/ui/widgets/data/TagList';
import {TextAreaField} from '@spudly/ui/widgets/form/TextAreaField';
import {TextField} from '@spudly/ui/widgets/form/TextField';
import {RecipeImageCropView, type RecipeImageCropViewProps} from '@spudly/ui/views/eciperay/RecipeImageCropView';
import {RecipeImageView, type RecipeImageViewProps} from '@spudly/ui/views/eciperay/RecipeImageView';
import {RecipeIngredientLinksView, type RecipeIngredientLinksViewProps} from '@spudly/ui/views/eciperay/RecipeIngredientLinksView';
import {RecipeIngredientLinkingView, type RecipeIngredientLinkingViewProps} from '@spudly/ui/views/eciperay/RecipeIngredientLinkingView';
import {RecipeIngredientListView, type RecipeIngredientListViewProps} from '@spudly/ui/views/eciperay/RecipeIngredientListView';
import {RecipeInstructionListView, type RecipeInstructionListViewProps} from '@spudly/ui/views/eciperay/RecipeInstructionListView';
import {RecipePendingImageView, type RecipePendingImageViewProps} from '@spudly/ui/views/eciperay/RecipePendingImageView';
import {RecipeTipsEditorView, type RecipeTipsEditorViewProps} from '@spudly/ui/views/eciperay/RecipeTipsEditorView';
import {RevertAction} from '@spudly/ui/views/eciperay/RevertAction';
import type {FC, ReactNode} from 'react';

/**
 * RecipeFormPage (#1017, DS #1137 migration): full host copy of the DS page
 * (design-system `main` src/pages/eciperay/RecipeFormPage.tsx), inlined into
 * @eciperay/client per the issue's copy-then-fix scope. This replaces the
 * earlier thin delegation wrapper: nothing here imports the page from
 * @spudly/ui — the page code lives in this package, and only its genuinely
 * reused widgets and views stay behind the @spudly/ui subpath exports
 * (widgets from @spudly/ui/widgets, views from @spudly/ui/views, and
 * BigFooterShell from @spudly/ui/pages, the same split RecipeDetailPage
 */

/**
 * (#1016) uses). Dependent views consumed only by this page: none — every
 * composed view (RecipeImageView, RecipeIngredientListView,
 * RecipeInstructionListView, RecipeImageCropView, RecipeIngredientLinksView,
 * RecipeIngredientLinkingView, RecipePendingImageView, RecipeTipsEditorView,
 * RevertAction) is genuinely reused across DS pages, so per step 2 of the
 * issue they stay behind the DS view exports. The DS-original deletion
 * (issue step 5) lands in a design-system PR, not here.
 */

/**
 * RecipeFormPage (#124, B3a): the recipe form's view layer — the
 * split view half of Eciperay's `RecipeForm` (the B2 audit's mixed
 * disposition: form view to the DS, the rest stays app-side). The
 * three screens that compose it — create (ManualEntry), edit recipe
 * (EditRecipe), edit draft version (EditVersion) — render it through
 * the shell pages in this folder (ManualEntryPage, EditRecipePage,
 * EditVersionPage), the same shell/body split the app screens have.
 *
 */

/**
 * The contract follows the #49 pattern, extended to a form:
 * - Controlled scalar values, one prop + one change callback per
 *   field (the RecipesPage filter idiom): the app host owns the
 *   form state, and with it everything the audit leaves app-side —
 *   parent-version diffing, the AI description/image calls, image
 *   upload, field validation, and submission. This view validates
 *   nothing and submits nothing: `onSubmit` is a bare intent, and
 *   the host builds the recipe input from its own state.
 */

/**
 * - Option data is app data: tag options cross
 *   as { value, label } view-models (the app owns the tags query);
 *   the tag selector is a row of
 *   selectable Badges (Badge's selectable form — a tag renders as
 *   a Badge, including when it selects). Tag loading
 *   crosses as `loadingTags` — while it is set, the tag row
 *   renders TagList's loading state (#278, tranche 4: exactly
 *   3 dummy pill skeletons at the Badge pill geometry, the
 */

/**
 *   region marked busy) instead of the selectable Badges; the
 *   rest of the form — user input, not loaded content — stays
 *   live.
 * - Version-diff presentation is view-model data: the host computes
 *   which fields changed (`changedFields`), the pre-formatted
 *   revert hint for each (`revertLabels`), and the changed-list
 *   banner lines; the view renders the DS fields' `changed` wash
 *   and the revert affordances, and reports revert intents through
 */

/**
 *   `onRevertField` / `onRevertTags` / `onRevertIngredients` /
 *   `onRevertInstructions`. Diffing itself never enters the view.
 * - The image section renders from props: the `image` data
 *   prop carries the view-half contract approved on #124
 *   (preview URI, busy flags, error, generate gate), and the
 *   page renders RecipeImageView with the image revert
 *   affordance as its header action. (The section's former
 *   render slot was removed in #683 — the data prop is the
 */

/**
 *   only path.)
 * - The pending-image dialog renders from props the same
 *   way (#1056): the `pendingImage` data prop carries the
 *   pending view's contract (the picked asset's URI plus
 *   use / crop / discard intents), and the page renders
 *   RecipePendingImageView from it while a selection is
 *   pending. The host keeps the picker flow and the pending
 *   state; the page renders the decision dialog itself.
 */

/**
 * - The image-crop dialog renders from props the same way
 *   (#1056): the `imageCrop` data prop carries the crop
 *   view's contract (the image, its natural dimensions, the
 *   crop rectangle in image pixels, the host's responder
 *   handler bags, and the nudge / apply / cancel intents),
 *   and the page renders RecipeImageCropView from it while
 *   the crop flow is open. The host keeps the crop state and
 *   the gesture interpretation; the page renders the frame,
 */

/**
 *   the crop box, and the buttons itself.
 * - The ingredient linking renders from props the same way
 *   (#1056): the `ingredientLinks` data prop carries the
 *   section view's contract (one link summary per step, the
 *   unreferenced names, the suggestion error, and the link /
 *   suggest intents), rendered after the tips section while
 *   the content is editable, and the `ingredientLinking`
 *   data prop carries the walk-through view's contract (the
 */

/**
 *   current step, its check rows, and the toggle /
 *   navigation / done intents) while the walk-through is
 *   open. The host keeps the link data and the walk state;
 *   the page renders the section and the walk-through
 *   itself.
 * - The tips editor renders from props the same way (#1056):
 *   the `tips` data prop carries the editor view's contract
 *   (keyed tip rows plus text-change / remove / add
 */

/**
 *   intents), and the page renders RecipeTipsEditorView from
 *   it. The host keeps the tip rows and folds the intents into
 *   its own state; the page renders the section's headings,
 *   fields, and remove/add actions itself. Tips reorder by
 *   drag through the editor's `renderDragHandle`, the lists'
 *   pattern — there are no move buttons.
 * - The sortable lists render from props the same way: the
 *   `ingredients` / `instructions` data props carry the list
 */

/**
 *   views' contracts (the settled #124 row view-models plus
 *   field-change / add / remove intents), and the page renders
 *   RecipeIngredientListView / RecipeInstructionListView from
 *   them. Stephen's 2026-11-09 boundary on #130 governs the
 *   split: the DS owns the row views and the list chrome; the
 *   hosts keep their drag containers (dnd-kit on web,
 *   DraggableFlatList on native) and bind the handle through
 *   the views' `renderDragHandle` — no drag library enters
 */

/**
 *   the DS, and a reorder crosses back as a new rows array.
 *   (The lists' former render slots were removed in #683 —
 *   the data props are the only paths.) While `contentLocked`
 *   is set, the lists are not rendered at all and the
 *   lock notice renders in their place — the app's behavior
 *   on the active version.
 *
 * Documented deviations from the app form's current rendering:
 */

/**
 * - The "Generate" buttons use the DS ghost Button
 *   treatment as designed; the app form's instance-level border /
 *   background overrides on those buttons do not cross.
 * - The app form's label rows were bespoke text; here every label
 *   row is the same composition, and the scalar fields render
 *   through the DS TextField / TextAreaField chrome (with the
 *   `changed` variant carrying the diff wash — see TextField).
 * - The page applies no styling itself (#119): the scroll region
 */

/**
 *   is ScrollRegion, the body stack is a Col at gap m, each field
 *   section is a LabeledField (the tags a LabeledGroup, the
 *   servings / prep / cook fields a EqualColumns row of
 *   LabeledFields), and the
 *   revert affordances and changed-list banners are the
 *   RevertAction and ChangedListBanner components — the page
 *   composes them and passes data and callbacks only.
 */

export type RecipeFormPageField =
  "title" | "description" | "servings" | "prepTimeMin" | "cookTimeMin" | "sourceUrl" | "image";

export type RecipeFormPageOption = {
  value: string;
  label: string;
};

// The image section's view-model lives with the view (#130);
// the page's contract name is an alias, so consumers of the
// page's types are untouched (the RecipeDetailPage ratings
// precedent). The view's `headerAction` is the page's own
// revert affordance, so it is not part of the data prop.
type RecipeFormPageImage = Omit<RecipeImageViewProps, "headerAction">;

// The sortable lists' view-models live with their views
// (#130, tranche T4); the page's contract names are aliases,
// the same precedent as the image section above. The list
// views carry no page-supplied chrome of their own, so the
// data props are the views' full contracts.
type RecipeFormPageIngredients = RecipeIngredientListViewProps;
type RecipeFormPageInstructions = RecipeInstructionListViewProps;

// The tips editor's view-model lives with its view (#1056);
// the page's contract name is an alias, the same precedent
// as the lists above.
type RecipeFormPageTips = RecipeTipsEditorViewProps;

// The pending-image dialog's view-model lives with its view
// (#1056); the page's contract name is an alias, the same
// precedent as the image section above.
type RecipeFormPagePendingImage = RecipePendingImageViewProps;

// The image-crop dialog's view-model lives with its view
// (#1056); the page's contract name is an alias, the same
// precedent as the image section above.
type RecipeFormPageImageCrop = RecipeImageCropViewProps;

// The ingredient-links section's view-model lives with its
// view (#1056); the page's contract name is an alias, the
// same precedent as the tips slot above.
type RecipeFormPageIngredientLinks = RecipeIngredientLinksViewProps;

// The linking walk-through's view-model lives with its view
// (#1056); the page's contract name is an alias, the same
// precedent as the tips slot above.
type RecipeFormPageIngredientLinking = RecipeIngredientLinkingViewProps;

export type RecipeFormPageProps = {
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
  /** The page header data (#857): when supplied, the shell renders the full AppTopBar above the content. */
  header?: BigFooterShellHeader;
  /** Controlled field values (text — the host parses numerics). */
  title: string;
  /** Reports each edit to the title field so the host can update `title`. */
  onTitleChange: (value: string) => void;
  /** The controlled value of the recipe description field. */
  description: string;
  /** Reports each edit to the description field so the host can update `description`. */
  onDescriptionChange: (value: string) => void;
  /** The controlled value of the servings field, as text — the host parses it to a number. */
  servings: string;
  /** Reports each edit to the servings field so the host can update `servings`. */
  onServingsChange: (value: string) => void;
  /** The controlled value of the prep-time field, in minutes as text — the host parses it to a number. */
  prepTimeMin: string;
  /** Reports each edit to the prep-time field so the host can update `prepTimeMin`. */
  onPrepTimeMinChange: (value: string) => void;
  /** The controlled value of the cook-time field, in minutes as text — the host parses it to a number. */
  cookTimeMin: string;
  /** Reports each edit to the cook-time field so the host can update `cookTimeMin`. */
  onCookTimeMinChange: (value: string) => void;
  /** The controlled value of the source-URL field — where the recipe came from. */
  sourceUrl: string;
  /** Reports each edit to the source-URL field so the host can update `sourceUrl`. */
  onSourceUrlChange: (value: string) => void;

  /** Tag picker: options come from the host's tags query. */
  tagOptions: RecipeFormPageOption[];
  /** The ids of the tags currently selected for the recipe, chosen from `tagOptions`. */
  tagIds: string[];
  /** Reports the full new selection of tag ids when the user changes the tag picker. */
  onTagIdsChange: (ids: string[]) => void;
  /** Tags query in flight: a spinner renders in place of the chips. */
  loadingTags?: boolean;

  /** Version-diff presentation (host-computed; see the header). A
   * field listed here gets the `changed` wash and, when its revert
   * label and the callback are provided, its revert affordance. */
  changedFields?: readonly RecipeFormPageField[];
  /** Pre-formatted parent-value hint per field, rendered after
   * "Revert to: " (the host formats parent values its own way). */
  revertLabels?: Partial<Record<RecipeFormPageField, string>>;
  /** Reverts the named changed field to its parent value (the version-diff affordance). */
  onRevertField?: (field: RecipeFormPageField) => void;
  /** Tags-changed revert hint (parent tag names, host-formatted);
   * its presence renders the tags row's revert affordance. */
  tagsRevertLabel?: string;
  /** Reverts the recipe's tags to their parent value. */
  onRevertTags?: () => void;
  /** Changed-list banner lines (host-formatted, parent summary
   * included); presence renders the banner above its list slot. */
  ingredientsChangedLabel?: string;
  /** Reverts the ingredient list to its parent version. */
  onRevertIngredients?: () => void;
  /** Changed-list banner line for the instructions (host-formatted, parent summary included); its presence renders the banner above the instruction list. */
  instructionsChangedLabel?: string;
  /** Reverts the instruction list to its parent version. */
  onRevertInstructions?: () => void;

  /** AI description generation: the call and its state stay
   * app-side; the button renders only when the callback is given. */
  onGenerateDescription?: () => void;
  /** Whether description generation is in flight; while true, the generate action shows its pending state. */
  isGeneratingDescription?: boolean;
  /** A host-reported failure from description generation, rendered with the description field; null or absent when generation has not failed. */
  descriptionError?: string | null;

  /** Active-version lock: the list slots are replaced by the lock
   * notice; scalars and tags stay editable (the app's behavior). */
  contentLocked?: boolean;

  /** The image section's data (the #124 view-half contract):
   * the page renders RecipeImageView from it. The page
   * supplies the view's `headerAction` itself (the image
   * revert affordance). */
  image?: RecipeFormPageImage | null;
  /** The ingredient list's data (the #124 row contracts plus
   * the list chrome's intents): the page renders
   * RecipeIngredientListView from it. The host's drag handle
   * binds through the view's `renderDragHandle` (see the
   * header). */
  ingredients?: RecipeFormPageIngredients | null;
  /** The instruction list's data: the page renders
   * RecipeInstructionListView from it. */
  instructions?: RecipeFormPageInstructions | null;
  /** The tips editor's data (#1056): the page renders
   * RecipeTipsEditorView from it. The host's drag handle
   * binds through the editor's `renderDragHandle`, the
   * lists' pattern. Like the lists, the editor does not
   * render while `contentLocked` is set. */
  tips?: RecipeFormPageTips | null;
  /** The pending-image dialog's data (#1056): while a picked
   * image waits for its use / crop / discard decision, the
   * host passes the pending view's contract here and the
   * page renders RecipePendingImageView from it. Presence
   * is the open state — the host passes null (or omits it)
   * when no selection is pending. */
  pendingImage?: RecipeFormPagePendingImage | null;
  /** The image-crop dialog's data (#1056): while the host's
   * crop flow is open on a pending selection, the host
   * passes the crop view's contract here — the image, its
   * natural dimensions, the crop rectangle in image pixels,
   * its responder handler bags, and the nudge / apply /
   * cancel intents — and the page renders
   * RecipeImageCropView from it. Presence is the open
   * state. */
  imageCrop?: RecipeFormPageImageCrop | null;
  /** The ingredient-links section's data (#1056): the host
   * passes the section view's contract here — one link
   * summary per instruction step, the unreferenced
   * ingredient names, the suggestion error, and the link /
   * suggest intents — and the page renders
   * RecipeIngredientLinksView from it after the tips
   * section while the content is editable. Omitting it
   * renders no section. */
  ingredientLinks?: RecipeFormPageIngredientLinks | null;
  /** The linking walk-through's data (#1056): while the
   * host's walk-through is open, the host passes the
   * walk-through view's contract here — the current step's
   * position, total, and body, its check rows, and the
   * toggle / navigation / done intents — and the page
   * renders RecipeIngredientLinkingView from it. Presence
   * is the open state. */
  ingredientLinking?: RecipeFormPageIngredientLinking | null;

  /** Submit row: a bare intent out; the label is the host's
   * ("Create Recipe" / "Save Changes" / "Save Draft"). */
  submitLabel: string;
  /** Save in flight: the button disables and shows
   * `submittingLabel`. */
  isSubmitting?: boolean;
  /** Label shown on the submit button while `isSubmitting` — the host's in-flight wording for the save. */
  submittingLabel?: string;
  /** Host-reported save failure, rendered above the submit row. */
  submitError?: string | null;
  /** Submits the recipe form with the current field values. */
  onSubmit: () => void;
};

export const RecipeFormPage: FC<RecipeFormPageProps> = props => {
  const {
    title,
    onTitleChange,
    description,
    onDescriptionChange,
    servings,
    onServingsChange,
    prepTimeMin,
    onPrepTimeMinChange,
    cookTimeMin,
    onCookTimeMinChange,
    sourceUrl,
    onSourceUrlChange,
    tagOptions,
    tagIds,
    onTagIdsChange,
    loadingTags = false,
    changedFields = [],
    revertLabels = {},
    onRevertField,
    tagsRevertLabel,
    onRevertTags,
    ingredientsChangedLabel,
    onRevertIngredients,
    instructionsChangedLabel,
    onRevertInstructions,
    onGenerateDescription,
    isGeneratingDescription = false,
    descriptionError,
    contentLocked = false,
    image,
    ingredients,
    instructions,
    tips,
    pendingImage,
    imageCrop,
    ingredientLinks,
    ingredientLinking,
    submitLabel,
    isSubmitting = false,
    submittingLabel = "Saving…",
    submitError,
    onSubmit,
  } = props;

  const isChanged = (field: RecipeFormPageField) => changedFields.includes(field);
  const revertAction = (field: RecipeFormPageField): ReactNode => {
    const label = revertLabels[field];
    if (!isChanged(field) || !label || !onRevertField) {
      return null;
    }
    return (
      <RevertAction
        label={label}
        onPress={() => {
          onRevertField(field);
        }}
      />
    );
  };

  const toggleTag = (value: string) => {
    onTagIdsChange(
      tagIds.includes(value) ? tagIds.filter((id) => id !== value) : [...tagIds, value],
    );
  };

  return (
    <BigFooterShell footer={props.footer} header={props.header} scrollMode="content">
      <ScrollRegion>
        <Col gap="m">
          <LabeledField label="Title" fieldId="recipe-title" action={revertAction("title")}>
            <TextField
              id="recipe-title"
              accessibilityLabel="Title"
              changed={isChanged("title")}
              value={title}
              onChangeText={onTitleChange}
            />
          </LabeledField>

          <LabeledField
            label="Description"
            fieldId="recipe-description"
            action={
              <>
                {revertAction("description")}
                {onGenerateDescription ? (
                  <Button
                    ghost
                    size="sm"
                    accessibilityLabel="Generate description"
                    disabled={!title.trim() || isGeneratingDescription}
                    onPress={onGenerateDescription}
                  >
                    {isGeneratingDescription ? "Generating…" : "Generate"}
                  </Button>
                ) : null}
              </>
            }
            error={descriptionError}
          >
            <TextAreaField
              id="recipe-description"
              accessibilityLabel="Description"
              changed={isChanged("description")}
              numberOfLines={3}
              value={description}
              onChangeText={onDescriptionChange}
            />
          </LabeledField>

          <EqualColumns>
            <LabeledField
              label="Servings"
              fieldId="recipe-servings"
              action={revertAction("servings")}
            >
              <TextField
                id="recipe-servings"
                accessibilityLabel="Servings"
                changed={isChanged("servings")}
                keyboardType="number-pad"
                value={servings}
                onChangeText={onServingsChange}
              />
            </LabeledField>
            <LabeledField
              label="Prep (min)"
              fieldId="recipe-prep-time"
              action={revertAction("prepTimeMin")}
            >
              <TextField
                id="recipe-prep-time"
                accessibilityLabel="Prep (min)"
                changed={isChanged("prepTimeMin")}
                keyboardType="number-pad"
                value={prepTimeMin}
                onChangeText={onPrepTimeMinChange}
              />
            </LabeledField>
            <LabeledField
              label="Cook (min)"
              fieldId="recipe-cook-time"
              action={revertAction("cookTimeMin")}
            >
              <TextField
                id="recipe-cook-time"
                accessibilityLabel="Cook (min)"
                changed={isChanged("cookTimeMin")}
                keyboardType="number-pad"
                value={cookTimeMin}
                onChangeText={onCookTimeMinChange}
              />
            </LabeledField>
          </EqualColumns>

          {image ? <RecipeImageView {...image} headerAction={revertAction("image")} /> : null}

          <LabeledField
            label="Source URL"
            fieldId="recipe-source-url"
            action={revertAction("sourceUrl")}
          >
            <TextField
              id="recipe-source-url"
              accessibilityLabel="Source URL"
              changed={isChanged("sourceUrl")}
              value={sourceUrl}
              onChangeText={onSourceUrlChange}
            />
          </LabeledField>

          <LabeledGroup
            label="Tags"
            action={
              tagsRevertLabel && onRevertTags ? (
                <RevertAction label={tagsRevertLabel} onPress={onRevertTags} />
              ) : null
            }
          >
            {loadingTags ? (
              <TagList tags={[]} loading />
            ) : (
              <ButtonRow>
                {tagOptions.map((option) => (
                  <Badge
                    key={option.value}
                    selected={tagIds.includes(option.value)}
                    onPress={() => {
                      toggleTag(option.value);
                    }}
                  >
                    {option.label}
                  </Badge>
                ))}
              </ButtonRow>
            )}
          </LabeledGroup>

          {contentLocked ? (
            <Alert
              severity="warning"
              message="Ingredients and instructions are locked on the active version. Create a draft to change them."
            />
          ) : null}

          {ingredientsChangedLabel && !contentLocked ? (
            <ChangedListBanner
              label={ingredientsChangedLabel}
              {...(onRevertIngredients ? { onRevert: onRevertIngredients } : {})}
            />
          ) : null}
          {contentLocked ? null : ingredients ? (
            <RecipeIngredientListView {...ingredients} />
          ) : null}

          {instructionsChangedLabel && !contentLocked ? (
            <ChangedListBanner
              label={instructionsChangedLabel}
              {...(onRevertInstructions ? { onRevert: onRevertInstructions } : {})}
            />
          ) : null}
          {contentLocked ? null : instructions ? (
            <RecipeInstructionListView {...instructions} />
          ) : null}

          {contentLocked ? null : tips ? <RecipeTipsEditorView {...tips} /> : null}
          {contentLocked ? null : ingredientLinks ? (
            <RecipeIngredientLinksView {...ingredientLinks} />
          ) : null}

          {submitError ? <Alert severity="error" message={submitError} /> : null}
          <Button disabled={isSubmitting} onPress={onSubmit}>
            {isSubmitting ? submittingLabel : submitLabel}
          </Button>
        </Col>
      </ScrollRegion>
      {pendingImage ? <RecipePendingImageView {...pendingImage} /> : null}
      {imageCrop ? <RecipeImageCropView {...imageCrop} /> : null}
      {ingredientLinking ? <RecipeIngredientLinkingView {...ingredientLinking} /> : null}
    </BigFooterShell>
  );
};
