/* eslint-disable max-lines -- single cohesive page form whose fields share one form state; splitting it would fragment the form definition (#902 T4) */
import type {FC} from 'react';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {AutocompletePicker} from '@spudly/ui/widgets/form/AutocompletePicker';
import {BoxSkeleton} from '@spudly/ui/widgets/feedback/BoxSkeleton';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Center} from '@spudly/ui/widgets/layout/Center';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {FormHeading} from '@spudly/ui/widgets/content/FormHeading';
import {FormScreenLayout} from '@spudly/ui/widgets/layout/FormScreenLayout';
import {LabeledGroup} from '@spudly/ui/widgets/form/LabeledGroup';
import {NumberStepper} from '@spudly/ui/widgets/form/NumberStepper';
import {TextAreaField} from '@spudly/ui/widgets/form/TextAreaField';
import {TextField} from '@spudly/ui/widgets/form/TextField';
import {TextSkeleton} from '@spudly/ui/widgets/feedback/TextSkeleton';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import {useLoadingScope} from '@spudly/ui/contexts/LoadingScope';

/**
 * MealPlanFormPage (#1013, DS #1137 migration): the meal plan form's view layer
 * and its ONLY host module (Stephen, 2026-12-09: one host copy per migrated
 * page) — the full implementation is copied from the DS page source into
 * @eciperay/client (host-copy tranche 1) so the DS original can be deleted (the
 * migration's step 5) and page changes no longer wait on a DS release. The
 * hosts keep their form state, validation, plan queries, and save mutations.
 */

/**
 * The sizable text line box: the DS TextSkeleton widget's SIZABLE_TEXT_LINE_BOX
 * constant (27), carried with the copy — it is not a package root export in the
 * pinned @spudly/ui, so the value is mirrored here until the DS exports it from
 * the package root.
 */
const SIZABLE_TEXT_LINE_BOX = 27;

/**
 * The form's fixed copy, hard-coded in the DS source and carried with the copy
 * (the MealDetailPage precedent): the field placeholders and the submit label.
 */
const pageCopy = {
  datePlaceholder: 'YYYY-MM-DD',
  titlePlaceholder: 'Plan title',
  notesPlaceholder: 'Notes (optional)',
  searchPlaceholder: 'Search meals & recipes…',
  savePlanLabel: 'Save plan',
};

/**
 * MealPlanFormPage (#125, B3b): the meal plan form's view layer — the split
 * view half of Eciperay's `MealPlanFormView` (the B2 audit's page-view
 * disposition: the form view to the DS; the screen keeps the plan/meals/recipes
 * queries, the form state in its edit-form hook, building the plan input, and
 * the save mutation).
 *
 * The contract is MealFormPage's, with the plan's two extra
 */
/**
 * Shapes:
 *
 * - The date range crosses as the two raw date strings the screen edits
 *   (`startsOn` / `endsOn`, "YYYY-MM-DD" values). The fields render as date
 *   fields (`type="date"`, so web gets a real date input with the same
 *   YYYY-MM-DD value contract; eciperay#334). On native, where `type` has no
 *   date-picker equivalent, the fields stay text entry with
 *   `keyboardType="numbers-and-punctuation"`: on iOS that is
 */
/**
 * The digits-and-punctuation pad; on Android no RN keyboardType offers a
 * digits-and-hyphen pad (`numeric` and `phone-pad` omit the hyphen and would
 * break the format), so Android falls back to the default keyboard, whose
 * available characters are set by the user's IME rather than guaranteed here.
 * Parsing and validation stay app-side, as in the app view.
 *
 * - The searchable entries are meals and recipes in one list.
 */
/**
 * Each entry crosses as a view-model carrying its host- composed selection
 * `key` (the app keys entries `meal:<id>` / `recipe:<id>` — the key format is
 * the host's form-state shape, so it is composed there, not here), its `kind`,
 * and its title; the picker label's kind prefix ("Meal · " / "Recipe · ") is
 * presentation, composed here (the MealPlanDetailPage entry-row precedent).
 *
 * - The entry picker is a search autocomplete (#383, the
 */
/**
 * MealFormPage contract): NOT a checkbox list of every meal and recipe. The
 * host runs the server-side search — the search text crosses out through
 * `onSearchTextChange`, the results and the in-flight flag cross back in as
 * `searchResults` / `isSearching`, and picking a result reports its key through
 * `onSelectEntry`. The selected entries cross as their own view-models
 * (`selectedEntries`), SEPARATELY from the search results,
 */
/**
 * And render as the picker's removable list (removal reports through
 * `onRemoveEntry`). A selected meal gets a quantity stepper; a selected recipe
 * gets quantity and servings steppers, the servings value falling back to the
 * recipe's own servings when the host has no override.
 *
 * - Each selected entry can also carry a day (#673): the day crosses as the raw
 *   date string the screen edits (`dayByKey`, "YYYY-MM-DD" values, or "" for no
 *   day),
 */
/**
 * Keyed by the entry's selection key. The per-entry day field renders only when
 * the host supplies `onDayChange` — hosts that omit the day props render
 * exactly as before. The field gets the same treatment as `startsOn` / `endsOn`
 * above (`type="date"`, so web gets a real date input with the same YYYY-MM-DD
 * value contract; on native it stays text entry with
 * `keyboardType="numbers-and-punctuation"`). No defaulting
 */
/**
 * A missing day to `startsOn`, no validation, and no clamping to the plan range
 * is baked in here — the host owns the value and its semantics.
 *
 * Details-only mode (eciperay #646, tranche 1): the entries section is
 * OPTIONAL. A host that omits the entry props (`onSelectEntry` is the marker)
 * gets a details-only form — title, notes, and dates — whose submit rule is the
 * title
 */
/**
 * Alone; entries are then added and edited on the plan's view page
 * (MealPlanDetailPage's inline editing). The create flow uses this mode: it
 * creates an empty plan and lands on the view page to fill it. Hosts that still
 * pass the entry props render the picker and steppers exactly as before.
 *
 * Submission is a bare intent (`onSubmit`); the disabled rule is the app view's
 * one presentation rule (a title and at
 */
/**
 * Least one selected entry). The page applies no styling itself (#119): the
 * heading is a FormHeading, the entry picker is a LabeledGroup (the label over
 * the picker, the group carrying the label as its name), each selected entry's
 * steppers are a Col at gap m, and the submit button is the column's last
 * direct child (its separation from the last field is the layout's own gap);
 * the page composes DS components and passes data and callbacks only.
 */
/**
 * Loading (#874, following the #278 pattern): while `loading`, the page renders
 * bones in the form's at-rest shape — the heading line, each field's
 * label-and-input stack (the notes area as one tall box), the entry picker's
 * box when the entries section would render, and the submit button's box — and
 * no controls render, so a host can mount the form before the plan it edits
 * resolves instead of
 */
/** Gating the screen on a spinner. */

export type MealPlanFormPageEntryOption = {
  /**
   * The host-composed selection key (`meal:<id>` / `recipe:<id>` in the app's
   * form state).
   */
  key: string;
  kind: 'meal' | 'recipe';
  title: string;
  /** Recipes only: the id the servings callback reports. */
  recipeId?: string;
  /**
   * Recipes only: the recipe's own servings — the stepper's value when the host
   * has no override.
   */
  servings?: number;
};

export type MealPlanFormPageProps = {
  /**
   * The page footer data (#410): one footer object supplied by the host; see
   * BigFooter.
   */
  footer?: BigFooterData;
  /** The controlled value of the plan title field. */
  title: string;
  /** Reports each edit to the title field so the host can update `title`. */
  onTitleChange: (value: string) => void;
  /** The controlled value of the plan notes field. */
  notes: string;
  /** Reports each edit to the notes field so the host can update `notes`. */
  onNotesChange: (value: string) => void;
  /**
   * The controlled value of the plan's start-date field, as text in the host's
   * date format.
   */
  startsOn: string;
  /**
   * Reports each edit to the start-date field so the host can update
   * `startsOn`.
   */
  onStartsOnChange: (value: string) => void;
  /**
   * The controlled value of the plan's end-date field, as text in the host's
   * date format.
   */
  endsOn: string;
  /** Reports each edit to the end-date field so the host can update `endsOn`. */
  onEndsOnChange: (value: string) => void;
  /**
   * The entry search text, held by the host, which runs the server-side search
   * it drives. Optional (details-only mode, #646 tranche 1): omit with the
   * other entry props.
   */
  searchText?: string;
  /**
   * Reports each edit to the entry search text so the host can update
   * `searchText` and re-run its search.
   */
  onSearchTextChange?: (value: string) => void;
  /**
   * Results of the host's search for `searchText`, in the host's order. A
   * selected entry need not appear here.
   */
  searchResults?: MealPlanFormPageEntryOption[];
  /**
   * The host's search is in flight: the picker shows its searching state
   * instead of the (stale) results.
   */
  isSearching?: boolean;
  /**
   * The host's entry search failed. Threaded to the picker (#393): while set,
   * the picker shows this error instead of "No meals or recipes found." — a
   * failed search must not read as no matches. Distinct from `error` (save
   * failures): pass search failures here.
   */
  searchError?: string | null | undefined;
  /**
   * The selected entries' view-models, in selection order — the removable list
   * and the steppers render in this order.
   */
  selectedEntries?: MealPlanFormPageEntryOption[];
  /** Quantity overrides by entry key (default 1). */
  quantityByKey?: Record<string, number>;
  /** Servings overrides by recipe id. */
  servingsByRecipeId?: Record<string, number>;
  /**
   * Servings-to-eat overrides by recipe id (#659). Optional: hosts that have
   * not adopted the eat control omit it and the eat stepper falls back only to
   * the recipe's own servings — the host's blank/divergent follow-cook logic is
   * NOT baked in here.
   */
  servingsToEatByRecipeId?: Record<string, number>;
  /**
   * Add the search result with this key to the selection. Its presence is the
   * marker that renders the entries section; omit it (with the other entry
   * props) for the details-only form (#646, tranche 1).
   */
  onSelectEntry?: (key: string) => void;
  /** Remove the selected entry with this key. */
  onRemoveEntry?: (key: string) => void;
  /**
   * Reports a quantity edit for the selected entry with this key, with its new
   * quantity.
   */
  onQuantityChange?: (key: string, quantity: number) => void;
  /**
   * Reports a servings edit for the plan recipe entry with this id, with its
   * new servings count.
   */
  onRecipeServingsChange?: (recipeId: string, servings: number) => void;
  /**
   * Report a servings-to-eat edit for one plan recipe entry, independently of
   * `onRecipeServingsChange` (#659).
   */
  onRecipeServingsToEatChange?: (recipeId: string, servings: number) => void;
  /**
   * Day overrides by entry key (#673): "YYYY-MM-DD" values, or "" for no day.
   * Optional: hosts that have not adopted the day control omit it (and
   * `onDayChange`) and no day fields render.
   */
  dayByKey?: Record<string, string>;
  /**
   * Report a day edit for one selected entry (#673). Its presence is what makes
   * the per-entry day fields render.
   */
  onDayChange?: (key: string, day: string) => void;
  /** Save in flight: the submit button disables. */
  isSaving?: boolean;
  /**
   * Loading state (#874): renders the skeleton shape described in the file
   * header; no controls render in this state.
   */
  loading?: boolean;
  /** Host-reported save failure, rendered above the submit row. */
  error?: string | null;
  /** Saves the meal plan with the current form values. */
  onSubmit: () => void;
};

/**
 * The picker's label for an entry: the kind prefix is presentation, composed
 * here (the entry-row precedent).
 */
function entryLabel(entry: MealPlanFormPageEntryOption): string {
  return `${entry.kind === 'meal' ? 'Meal' : 'Recipe'} · ${entry.title}`;
}

/**
 * One labeled field's skeleton (#874): the label bone sits centered in the
 * field Label's own line box (SIZABLE_TEXT_LINE_BOX, 27) over the input's box
 * (44, a TextField input's minimum height) — the NutritionGoalsForm
 * field-skeleton measurement, so the bones hold the loaded field's height
 * instead of sliding off it.
 */
const FieldSkeleton: FC = () => {
  return (
    <Col gap="xs">
      <Center
        width="35%"
        height={SIZABLE_TEXT_LINE_BOX}
        horizontal={false}
      >
        <TextSkeleton
          size="sm"
          lines={1}
        />
      </Center>
      <BoxSkeleton height={44} />
    </Col>
  );
};

type SelectedEntryControlsProps = {
  option: MealPlanFormPageEntryOption;
  quantityByKey: Record<string, number>;
  servingsByRecipeId: Record<string, number>;
  servingsToEatByRecipeId?: Record<string, number> | undefined;
  dayByKey?: Record<string, string> | undefined;
  onQuantityChange?: ((key: string, quantity: number) => void) | undefined;
  onRecipeServingsChange?:
    ((recipeId: string, servings: number) => void) | undefined;
  onRecipeServingsToEatChange?:
    ((recipeId: string, servings: number) => void) | undefined;
  onDayChange?: ((key: string, day: string) => void) | undefined;
};

const SelectedEntryControls: FC<SelectedEntryControlsProps> = ({
  option,
  quantityByKey,
  servingsByRecipeId,
  servingsToEatByRecipeId,
  dayByKey,
  onQuantityChange,
  onRecipeServingsChange,
  onRecipeServingsToEatChange,
  onDayChange,
}) => {
  const key = option.key;
  const quantityStepper = (
    <NumberStepper
      label={`Quantity · ${option.title}`}
      value={quantityByKey[key] ?? 1}
      min={1}
      onChange={value => {
        onQuantityChange?.(key, value);
      }}
    />
  );
  const dayField = onDayChange ? (
    <TextField
      label={`Day · ${option.title}`}
      type="date"
      keyboardType="numbers-and-punctuation"
      value={dayByKey?.[key] ?? ''}
      onChangeText={value => {
        onDayChange(key, value);
      }}
      placeholder={pageCopy.datePlaceholder}
    />
  ) : null;
  if (option.kind === 'meal' || !option.recipeId) {
    return (
      <Col gap="m">
        {quantityStepper}
        {dayField}
      </Col>
    );
  }
  const recipeId = option.recipeId;
  return (
    <Col gap="m">
      {quantityStepper}
      <NumberStepper
        label={`Servings to cook · ${option.title}`}
        value={servingsByRecipeId[recipeId] ?? option.servings ?? 1}
        min={1}
        onChange={value => {
          onRecipeServingsChange?.(recipeId, value);
        }}
      />
      <NumberStepper
        label={`Servings to eat · ${option.title}`}
        value={servingsToEatByRecipeId?.[recipeId] ?? option.servings ?? 1}
        min={1}
        onChange={value => {
          onRecipeServingsToEatChange?.(recipeId, value);
        }}
      />
      {dayField}
    </Col>
  );
};

export const MealPlanFormPage: FC<MealPlanFormPageProps> = ({
  title,
  onTitleChange,
  notes,
  onNotesChange,
  startsOn,
  onStartsOnChange,
  endsOn,
  onEndsOnChange,
  searchText = '',
  onSearchTextChange,
  searchResults = [],
  isSearching = false,
  searchError,
  selectedEntries = [],
  quantityByKey = {},
  servingsByRecipeId = {},
  servingsToEatByRecipeId,
  onSelectEntry,
  onRemoveEntry,
  onQuantityChange,
  onRecipeServingsChange,
  onRecipeServingsToEatChange,
  dayByKey,
  onDayChange,
  isSaving = false,
  loading = false,
  error,
  onSubmit,
  footer,
}) => {
  const showSkeleton = useLoadingScope(loading);
  // Details-only mode (#646, tranche 1): no entry handler, no
  // entries section — and the submit rule drops its
  // at-least-one-entry clause.
  const showEntries = onSelectEntry !== undefined;
  if (showSkeleton) {
    return (
      <BigFooterShell footer={footer}>
        <FormScreenLayout>
          {/* The form's at-rest shape as bones (#874): the
              heading line, the title / starts-on / ends-on
              fields' label-and-input stacks, the notes area as
              one tall box (its 4-line TextArea), the entry
              picker's box when the entries section would
              render, and the submit button's box last. */}
          <TextSkeleton
            size="lg"
            lines={1}
          />
          <FieldSkeleton />
          <BoxSkeleton height={112} />
          <FieldSkeleton />
          <FieldSkeleton />
          {showEntries ? <BoxSkeleton height={44} /> : null}
          <BoxSkeleton height={48} />
        </FormScreenLayout>
      </BigFooterShell>
    );
  }
  return (
    <BigFooterShell footer={footer}>
      <FormScreenLayout>
        <FormHeading>{title.trim() ? title : 'Meal plan'}</FormHeading>
        <TextField
          label="Title"
          value={title}
          onChangeText={onTitleChange}
          placeholder={pageCopy.titlePlaceholder}
        />
        <TextAreaField
          value={notes}
          onChangeText={onNotesChange}
          placeholder={pageCopy.notesPlaceholder}
          numberOfLines={4}
        />
        <TextField
          label="Starts on"
          type="date"
          keyboardType="numbers-and-punctuation"
          value={startsOn}
          onChangeText={onStartsOnChange}
          placeholder={pageCopy.datePlaceholder}
        />
        <TextField
          label="Ends on"
          type="date"
          keyboardType="numbers-and-punctuation"
          value={endsOn}
          onChangeText={onEndsOnChange}
          placeholder={pageCopy.datePlaceholder}
        />
        {showEntries ? (
          <>
            <LabeledGroup label="Meals & recipes">
              <AutocompletePicker
                searchText={searchText}
                onSearchTextChange={value => {
                  onSearchTextChange?.(value);
                }}
                searchResults={searchResults.map(entry => ({
                  id: entry.key,
                  label: entryLabel(entry),
                  ...(entry.servings === undefined
                    ? {}
                    : {detail: `${entry.servings} servings`}),
                }))}
                isSearching={isSearching}
                searchError={searchError}
                onSelectResult={key => {
                  onSelectEntry(key);
                }}
                selectedItems={selectedEntries.map(entry => ({
                  id: entry.key,
                  label: entryLabel(entry),
                }))}
                onRemoveSelectedItem={key => {
                  onRemoveEntry?.(key);
                }}
                placeholder={pageCopy.searchPlaceholder}
                searchAccessibilityLabel="Search meals and recipes"
                noResultsMessage="No meals or recipes found."
              />
            </LabeledGroup>
            {selectedEntries.map(option => (
              <SelectedEntryControls
                key={option.key}
                option={option}
                quantityByKey={quantityByKey}
                servingsByRecipeId={servingsByRecipeId}
                servingsToEatByRecipeId={servingsToEatByRecipeId}
                dayByKey={dayByKey}
                onQuantityChange={onQuantityChange}
                onRecipeServingsChange={onRecipeServingsChange}
                onRecipeServingsToEatChange={onRecipeServingsToEatChange}
                onDayChange={onDayChange}
              />
            ))}
          </>
        ) : null}
        {error ? (
          <Alert
            severity="error"
            message={error}
          />
        ) : null}
        <Button
          variant="primary"
          accessibilityLabel="Save plan"
          disabled={
            !title.trim() ||
            (showEntries && selectedEntries.length === 0) ||
            isSaving
          }
          onPress={onSubmit}
        >
          {pageCopy.savePlanLabel}
        </Button>
      </FormScreenLayout>
    </BigFooterShell>
  );
};