import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {ButtonRow} from '@spudly/ui/widgets/actions/ButtonRow';
import {FormScreenLayout} from '@spudly/ui/widgets/layout/FormScreenLayout';
import {PreviewCard} from '@spudly/ui/widgets/content/PreviewCard';
import {SelectField} from '@spudly/ui/widgets/form/SelectField';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextField} from '@spudly/ui/widgets/form/TextField';
import {Thumbnail} from '@spudly/ui/widgets/data/Thumbnail';
import {RecipePreviewView} from '@spudly/ui/views/eciperay/RecipePreviewView';
import type {RecipePreviewViewProps} from '@spudly/ui/views/eciperay/RecipePreviewView';
import type {FC} from 'react';

/**
 * ImportReviewPage (#1003, DS #1137 migration): full host copy of the DS
 * page (design-system `main` src/pages/eciperay/ImportReviewPage.tsx),
 * inlined into @eciperay/client per the issue's copy-then-fix scope.
 * This replaces the earlier thin delegation wrapper: nothing here
 * imports the page from @spudly/ui — the page code lives in this package.
 */
/**
 * Only its genuinely reused pieces stay behind the @spudly/ui subpath
 * exports (widgets from @spudly/ui/widgets, RecipePreviewView from
 * @spudly/ui/views, and BigFooterShell from @spudly/ui/pages, the same
 * split RecipeFormPage (#1017) uses). Dependent views consumed only by
 * this page: none — RecipePreviewView is genuinely reused (AiSessionPage
 * renders it too), so per step 2 it stays behind the DS view export.
 */
/**
 * The DS-original deletion (issue step 5) lands in a design-system PR
 * under design-system #1292, not here. Host lint adaptations: the
 * component is an FC const arrow, and the page's literal copy lives in
 * the `pageCopy` object below (the MealFormPage idiom) instead of raw
 * JSX text.
 */
/**
 * ImportReviewPage (#126, B3c): the import review step — the
 * split view half of Eciperay's `ImportReviewView` (the B2
 * audit's page-view disposition). The step's screen keeps the
 * parsed recipe, the accept/edit mutations, and navigation;
 * this view renders the review and reports the two intents.
 */
/**
 * The parsed recipe's preview crosses as data (#684): the
 * host supplies the parsed recipe's preview content and this
 * page renders the shared RecipePreviewView — the DS-side
 * counterpart of the app's `RecipeInputPreview`, fed by the
 * same parsed data. The description's version label is host
 * data and crosses as a string; the accept/edit pending labels
 * are presentation of the host's mutation states, mirrored
 * from the app view.
 */
/**
 * Provenance (#957, for eciperay #609): the host may supply
 * provenance type options plus the selected type/value and
 * their change callbacks; the page renders the type selection
 * in the review form and reveals the free-text value field
 * only when the selected type requires one. The type list is
 * host data — the DS hardcodes no provenance types.
 */
/**
 * De-styled for #119: the shared pieces are the library's —
 * the hero image is Thumbnail's `banner` presentation (the
 * full-width 192px cover shape it was extracted from), the
 * title is Text's `formTitle` variant, the actions sit in a
 * ButtonRow, and the section rhythm is FormScreenLayout's
 * own. The preview view sits in the library's PreviewCard —
 * the bordered surface frame extracted in #331 from this
 * page's and AiSessionPage's identical hand-styled frames
 */
/**
 * (AiSessionPage frames its preview stage with the same
 * component, titled, with its finalize action as the actions
 * row).
 */

/**
 * One provenance type the host offers on the review step
 * (#957, for eciperay #609): the host owns the type list — the
 * DS carries no domain list of provenance types. `requiresValue`
 * marks a type whose selection reveals the free-text value
 * field (e.g. a cookbook type, whose value is the cookbook's
 * name typed by hand — no lookup or catalog); `valueLabel`
 * names that field for the type.
 */
export type ImportReviewProvenanceOption = {
  id: string;
  label: string;
  requiresValue?: boolean;
  valueLabel?: string;
};

export type ImportReviewPageProps = {
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
  /** Label naming the imported recipe's version, rendered in the review's header. */
  versionLabel: string;
  /** The imported recipe's image URL, rendered as the review's hero image; null or absent renders no image. */
  imageUrl?: string | null;
  /**
   * Accessible name for the hero image (hosts pass the recipe
   * title, as the retired web view's alt text did). Applied as
   * the image's `accessibilityLabel` — react-native-web renders
   * it as the image's `alt` text on web; omit it only for a
   * purely decorative image.
   */
  imageAlt?: string;
  /** The parsed recipe's preview data (#684): rendered by the
   * page as RecipePreviewView inside the PreviewCard. */
  preview: RecipePreviewViewProps;
  /**
   * The provenance types the host offers (#957). Omit (or pass
   * an empty list) and no provenance field renders — existing
   * hosts are unaffected until they wire the props.
   */
  provenanceOptions?: ImportReviewProvenanceOption[];
  /** The selected provenance type's id, from `provenanceOptions`. */
  provenanceTypeId?: string;
  /** Reports the provenance type the user selected, by its option id. */
  onProvenanceTypeChange?: (typeId: string) => void;
  /**
   * The free-text provenance value, shown only when the
   * selected option's `requiresValue` is set.
   */
  provenanceValue?: string;
  /** Reports each edit to the free-text provenance value. */
  onProvenanceValueChange?: (value: string) => void;
  /** A host-reported failure message, rendered as the page's error alert; null or absent when there is no error. */
  error?: string | null;
  /** Whether any review request is in flight; while true, the page's actions show their busy state. */
  busy: boolean;
  /** Whether the accept request is in flight; while true, the accept action shows its pending state. */
  acceptPending: boolean;
  /** Whether starting the edit flow is in flight; while true, the edit action shows its pending state. */
  editsPending: boolean;
  /** Accepts the imported recipe as reviewed, saving it. */
  onAccept: () => void;
  /** Leaves the review to edit the imported recipe's fields. */
  onStartEdits: () => void;
};

const pageCopy = {
  title: 'Review Import',
  hint: (versionLabel: string) =>
    `This is your imported recipe (${versionLabel}). Looks good, or make edits to create a draft version.`,
  provenanceLabel: 'Provenance',
  provenancePlaceholder: 'Select provenance',
  savingLabel: 'Saving…',
  looksGoodLabel: 'Looks good',
  creatingDraftLabel: 'Creating draft…',
  makeEditsLabel: 'Make edits',
};

export const ImportReviewPage: FC<ImportReviewPageProps> = ({
  versionLabel,
  imageUrl,
  imageAlt,
  preview,
  provenanceOptions,
  provenanceTypeId,
  onProvenanceTypeChange,
  provenanceValue,
  onProvenanceValueChange,
  error,
  busy,
  acceptPending,
  editsPending,
  onAccept,
  onStartEdits,
  footer,
}) => {
  const selectedProvenanceOption = provenanceOptions?.find(
    (option) => option.id === provenanceTypeId,
  );
  const showProvenanceValue = selectedProvenanceOption?.requiresValue === true;
  return (
    <BigFooterShell footer={footer}>
      <FormScreenLayout>
        <Text variant="formTitle">{pageCopy.title}</Text>
        <Text variant="hint">{pageCopy.hint(versionLabel)}</Text>
        {imageUrl ? (
          <Thumbnail
            variant="banner"
            src={imageUrl}
            {...(imageAlt ? { accessibilityLabel: imageAlt } : {})}
          />
        ) : null}
        <PreviewCard>
          <RecipePreviewView {...preview} />
        </PreviewCard>
        {provenanceOptions && provenanceOptions.length > 0 ? (
          <SelectField
            label={pageCopy.provenanceLabel}
            placeholder={pageCopy.provenancePlaceholder}
            options={provenanceOptions.map((option) => ({
              value: option.id,
              label: option.label,
            }))}
            {...(provenanceTypeId ? { value: provenanceTypeId } : {})}
            {...(onProvenanceTypeChange
              ? { onValueChange: onProvenanceTypeChange }
              : {})}
            disabled={busy}
          />
        ) : null}
        {showProvenanceValue ? (
          <TextField
            label={selectedProvenanceOption.valueLabel ?? selectedProvenanceOption.label}
            value={provenanceValue ?? ""}
            {...(onProvenanceValueChange
              ? { onChangeText: onProvenanceValueChange }
              : {})}
            disabled={busy}
          />
        ) : null}
        {error ? <Alert severity="error" message={error} /> : null}
        <ButtonRow>
          <Button variant="primary" disabled={busy} onPress={onAccept}>
            {acceptPending ? pageCopy.savingLabel : pageCopy.looksGoodLabel}
          </Button>
          <Button variant="secondary" disabled={busy} onPress={onStartEdits}>
            {editsPending ? pageCopy.creatingDraftLabel : pageCopy.makeEditsLabel}
          </Button>
        </ButtonRow>
      </FormScreenLayout>
    </BigFooterShell>
  );
};
