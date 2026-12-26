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
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextAreaField} from '@spudly/ui/widgets/form/TextAreaField';
import {TextField} from '@spudly/ui/widgets/form/TextField';
import {TextSkeleton} from '@spudly/ui/widgets/feedback/TextSkeleton';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import {useLoadingScope} from '@spudly/ui/contexts/LoadingScope';

/**
 * MealFormPage (#1011, DS #1137 migration): the meal form's view layer and its
 * ONLY host module (Stephen, 2026-12-09: one host copy per migrated page) — the
 * full implementation is copied from the DS page source into @eciperay/client
 * (host-copy tranche 1) so the DS original can be deleted (the migration's step
 * 5) and page changes no longer wait on a DS release. The hosts keep their form
 * state, validation, meal queries, and save mutations.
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
 * (the MealDetailPage precedent): the field placeholders and the action labels.
 */
const pageCopy = {
  ingredientNamePlaceholder: 'Ingredient name',
  quantityPlaceholder: 'Quantity',
  unitPlaceholder: 'Unit (e.g. cups)',
  servingsPlaceholder: 'Servings this entry covers',
  servingsToEatPlaceholder: 'Servings to eat this entry covers',
  removeIngredientLabel: 'Remove ingredient',
  titlePlaceholder: 'Meal title',
  notesPlaceholder: 'Notes (optional)',
  searchPlaceholder: 'Search recipes…',
  addIngredientLabel: 'Add ingredient',
  saveMealLabel: 'Save meal',
};

/**
 * MealFormPage (#125, B3b): the meal form's view layer — the split view half of
 * Eciperay's `MealFormView` (the B2 audit's page-view disposition: the form
 * view to the DS; the screen keeps the meal query, the form state, building the
 * meal input, and the save mutation).
 *
 * The contract follows the #49 pattern, extended to a form (the RecipeFormPage
 * idiom):
 */
/**
 * - Controlled values, one prop + one change callback per field: the app screen
 *   owns the form state and everything the audit leaves app-side — validation,
 *   submission, the save mutation. This view validates nothing: the submit
 *   button's disabled state is the one presentation rule the app view encodes
 *   (a title and at least one selected recipe), and `onSubmit` is a bare
 *   intent.
 * - The recipe picker is a search autocomplete (#383, Stephen's
 */
/**
 * Directive from eciperay#359): NOT a checkbox list of the whole library. The
 * host runs the server-side search — the search text crosses out through
 * `onSearchTextChange`, the results and the in-flight flag cross back in as
 * `searchResults` / `isSearching`, and picking a result reports through
 * `onSelectRecipe`. The picker is the DS AutocompletePicker, which also renders
 * the selected recipes as a removable list (removal reports through
 */
/**
 * `onRemoveRecipe`) and stays available to add more after each selection.
 *
 * - Selected recipes cross as their own view-models (`selectedRecipes`),
 *   SEPARATELY from the search results: under a server-side search a selected
 *   recipe need not be in the current results at all, so the servings steppers
 *   below read the recipe's own servings from the selection, never from a
 *   results lookup.
 */
/**
 * - Each selected recipe gets a servings stepper in selection order, falling back
 *   to the recipe's own servings when the host has no override — the fallback
 *   is presentation of the host's data, computed here as in the app view.
 * - The heading is the form's title value (or "Meal" while it is empty),
 *   mirroring the app view's form-layout title.
 *
 * The shell is the DS FormScreenLayout (the centered form
 */
/**
 * Column the app screens render today), with the heading composed through
 * FormHeading — the app composes the same two through its adapters. The page
 * applies no styling itself (#119): the picker is a LabeledGroup (the label
 * over the picker, the group carrying the label as its name) and the submit
 * button is the column's last direct child (its separation from the last field
 * is the layout's own gap); the page composes DS components and passes data
 * and
 */
/**
 * Callbacks only.
 *
 * Loading (#874, following the #278 pattern): while `loading`, the page renders
 * bones in the form's at-rest shape — the heading line, the title field's
 * label-and-input stack, the notes area as one tall box, the recipe picker's
 * box, and the submit button's box — and no controls render, so a host can
 * mount the form before the
 */
/**
 * Meal it edits resolves instead of gating the screen on a spinner. (The
 * servings steppers and the direct-ingredients section render per selection /
 * host opt-in, so they carry no at-rest bone.)
 */

export type MealFormPageRecipeOption = {
  id: string;
  label: string;
  /**
   * The recipe's own servings — the stepper's value when the host has no
   * override in `servingsByRecipeId`.
   */
  servings: number;
};

type MealFormPageIngredient = {
  id: string;
  /** The ingredient's name, as entered. */
  name: string;
  /**
   * Free-text quantity ("2", "1/2"), as entered — the host validates and parses
   * it (#440: quantity/unit cross as free-text strings matching the host's
   * meal-ingredient shape; unit and nutrition knowledge stays host-side).
   */
  quantity: string;
  /** Free-text unit ("cups", "tbsp"), as entered. */
  unit: string;
  /**
   * Free-text entry servings, as entered — the servings this entry's quantity
   * covers (the eciperay #363 entry-level servings correction).
   */
  servings: string;
  /**
   * Free-text entry servings to eat, as entered — the servings to eat this
   * entry's quantity covers (#659, the #363 cook/eat split at the ingredient
   * level). Blank is a real value the host interprets; it crosses as "".
   */
  servingsToEat: string;
};

/**
 * A partial edit to one ingredient entry, reported through `onIngredientChange`
 * — the fields the user changed.
 */
type MealFormPageIngredientPatch = Partial<Omit<MealFormPageIngredient, 'id'>>;

export type MealFormPageProps = {
  /**
   * The page footer data (#410): one footer object supplied by the host; see
   * BigFooter.
   */
  footer?: BigFooterData;
  /** The controlled value of the meal title field. */
  title: string;
  /** Reports each edit to the title field so the host can update `title`. */
  onTitleChange: (value: string) => void;
  /** The controlled value of the meal notes field. */
  notes: string;
  /** Reports each edit to the notes field so the host can update `notes`. */
  onNotesChange: (value: string) => void;
  /**
   * The recipe search text, held by the host, which runs the server-side search
   * it drives.
   */
  searchText: string;
  /**
   * Reports each edit to the recipe search text so the host can update
   * `searchText` and re-run its search.
   */
  onSearchTextChange: (value: string) => void;
  /**
   * Results of the host's search for `searchText`, in the host's order. A
   * selected recipe need not appear here.
   */
  searchResults: MealFormPageRecipeOption[];
  /**
   * The host's search is in flight: the picker shows its searching state
   * instead of the (stale) results.
   */
  isSearching?: boolean;
  /**
   * The host's recipe search failed. Threaded to the picker (#393): while set,
   * the picker shows this error instead of "No recipes found." — a failed
   * search must not read as no matches. Distinct from `error` (save failures):
   * pass search failures here.
   */
  searchError?: string | null | undefined;
  /**
   * The selected recipes' view-models, in selection order — the removable list
   * and the steppers render in this order.
   */
  selectedRecipes: MealFormPageRecipeOption[];
  /** Servings overrides by recipe id. */
  servingsByRecipeId: Record<string, number>;
  /**
   * Servings-to-eat overrides by recipe id (#659). Optional: hosts that have
   * not adopted the eat control omit it and the eat stepper falls back only to
   * the recipe's own servings — the host's blank/divergent follow-cook logic is
   * NOT baked in here.
   */
  servingsToEatByRecipeId?: Record<string, number>;
  /** Add the search result with this id to the selection. */
  onSelectRecipe: (recipeId: string) => void;
  /** Remove the selected recipe with this id. */
  onRemoveRecipe: (recipeId: string) => void;
  /**
   * Reports a servings edit for the selected recipe with this id, with its new
   * servings count.
   */
  onServingsChange: (recipeId: string, servings: number) => void;
  /**
   * Report a servings-to-eat edit for one selected recipe, independently of
   * `onServingsChange` (#659).
   */
  onServingsToEatChange?: (recipeId: string, servings: number) => void;
  /**
   * The meal's direct ingredients (#440), in entry order — ingredients entered
   * on the meal itself, not through a selected recipe. The section renders only
   * when the host opts in by passing BOTH `onAddIngredient` and
   * `onIngredientChange` (an editable section needs its edit handler — add
   * alone would render fields that cannot change); hosts that have not adopted
   * direct ingredients see the form exactly as before.
   */
  ingredients?: MealFormPageIngredient[];
  /**
   * Append a new, empty direct-ingredient entry. Passing this callback together
   * with `onIngredientChange` opts the form into the ingredients section.
   */
  onAddIngredient?: () => void;
  /** Remove the direct-ingredient entry with this id. */
  onRemoveIngredient?: (ingredientId: string) => void;
  /** Report an edit to one direct-ingredient entry. */
  onIngredientChange?: (
    ingredientId: string,
    patch: MealFormPageIngredientPatch,
  ) => void;
  /** Save in flight: the submit button disables. */
  isSaving?: boolean;
  /**
   * Loading state (#874): renders the skeleton shape described in the file
   * header; no controls render in this state.
   */
  loading?: boolean;
  /** Host-reported save failure, rendered above the submit row. */
  error?: string | null;
  /** Saves the meal with the current form values. */
  onSubmit: () => void;
};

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

type MealIngredientEntryProps = {
  ingredient: MealFormPageIngredient;
  index: number;
  onIngredientChange: (
    ingredientId: string,
    patch: MealFormPageIngredientPatch,
  ) => void;
  onRemoveIngredient?: ((ingredientId: string) => void) | undefined;
};

const MealIngredientEntry: FC<MealIngredientEntryProps> = ({
  ingredient,
  index,
  onIngredientChange,
  onRemoveIngredient,
}) => {
  const entryLabel = ingredient.name.trim() || `Ingredient ${index + 1}`;
  return (
    <Col gap="m">
      <Text variant="subheading">{entryLabel}</Text>
      <TextField
        label={`${entryLabel} — Name`}
        value={ingredient.name}
        onChangeText={value => {
          onIngredientChange(ingredient.id, {name: value});
        }}
        placeholder={pageCopy.ingredientNamePlaceholder}
      />
      <TextField
        label={`${entryLabel} — Quantity`}
        value={ingredient.quantity}
        onChangeText={value => {
          onIngredientChange(ingredient.id, {quantity: value});
        }}
        placeholder={pageCopy.quantityPlaceholder}
      />
      <TextField
        label={`${entryLabel} — Unit`}
        value={ingredient.unit}
        onChangeText={value => {
          onIngredientChange(ingredient.id, {unit: value});
        }}
        placeholder={pageCopy.unitPlaceholder}
      />
      <TextField
        label={`${entryLabel} — Servings`}
        value={ingredient.servings}
        onChangeText={value => {
          onIngredientChange(ingredient.id, {servings: value});
        }}
        placeholder={pageCopy.servingsPlaceholder}
      />
      <TextField
        label={`${entryLabel} — Servings to eat`}
        value={ingredient.servingsToEat}
        onChangeText={value => {
          onIngredientChange(ingredient.id, {servingsToEat: value});
        }}
        placeholder={pageCopy.servingsToEatPlaceholder}
      />
      {onRemoveIngredient ? (
        <Button
          variant="secondary"
          accessibilityLabel={`Remove ${entryLabel}`}
          onPress={() => {
            onRemoveIngredient(ingredient.id);
          }}
        >
          {pageCopy.removeIngredientLabel}
        </Button>
      ) : null}
    </Col>
  );
};

export const MealFormPage: FC<MealFormPageProps> = ({
  title,
  onTitleChange,
  notes,
  onNotesChange,
  searchText,
  onSearchTextChange,
  searchResults,
  isSearching = false,
  searchError,
  selectedRecipes,
  servingsByRecipeId,
  servingsToEatByRecipeId,
  onSelectRecipe,
  onRemoveRecipe,
  onServingsChange,
  onServingsToEatChange,
  ingredients = [],
  onAddIngredient,
  onRemoveIngredient,
  onIngredientChange,
  isSaving = false,
  loading = false,
  error,
  onSubmit,
  footer,
}) => {
  const showSkeleton = useLoadingScope(loading);
  if (showSkeleton) {
    return (
      <BigFooterShell footer={footer}>
        <FormScreenLayout>
          {/* The form's at-rest shape as bones (#874): the
              heading line, the title field's label-and-input
              stack, the notes area as one tall box (its
              4-line TextArea), the recipe picker's box, and
              the submit button's box last. */}
          <TextSkeleton
            size="lg"
            lines={1}
          />
          <FieldSkeleton />
          <BoxSkeleton height={112} />
          <BoxSkeleton height={44} />
          <BoxSkeleton height={48} />
        </FormScreenLayout>
      </BigFooterShell>
    );
  }
  return (
    <BigFooterShell footer={footer}>
      <FormScreenLayout>
        <FormHeading>{title.trim() ? title : 'Meal'}</FormHeading>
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
        <LabeledGroup label="Recipes">
          <AutocompletePicker
            searchText={searchText}
            onSearchTextChange={onSearchTextChange}
            searchResults={searchResults.map(recipe => ({
              id: recipe.id,
              label: recipe.label,
              detail: `${recipe.servings} servings`,
            }))}
            isSearching={isSearching}
            searchError={searchError}
            onSelectResult={onSelectRecipe}
            selectedItems={selectedRecipes.map(recipe => ({
              id: recipe.id,
              label: recipe.label,
            }))}
            onRemoveSelectedItem={onRemoveRecipe}
            placeholder={pageCopy.searchPlaceholder}
            searchAccessibilityLabel="Search recipes"
            noResultsMessage="No recipes found."
          />
        </LabeledGroup>
        {selectedRecipes.map(recipe => (
          <Col
            gap="m"
            key={recipe.id}
          >
            <NumberStepper
              label={`Servings to cook · ${recipe.label}`}
              value={servingsByRecipeId[recipe.id] ?? recipe.servings}
              min={1}
              onChange={value => {
                onServingsChange(recipe.id, value);
              }}
            />
            <NumberStepper
              label={`Servings to eat · ${recipe.label}`}
              value={servingsToEatByRecipeId?.[recipe.id] ?? recipe.servings}
              min={1}
              onChange={value => {
                onServingsToEatChange?.(recipe.id, value);
              }}
            />
          </Col>
        ))}
        {onAddIngredient && onIngredientChange ? (
          <LabeledGroup label="Ingredients">
            <Col gap="m">
              {ingredients.map((ingredient, index) => (
                <MealIngredientEntry
                  key={ingredient.id}
                  ingredient={ingredient}
                  index={index}
                  onIngredientChange={onIngredientChange}
                  onRemoveIngredient={onRemoveIngredient}
                />
              ))}
              <Button
                variant="secondary"
                accessibilityLabel="Add ingredient"
                onPress={onAddIngredient}
              >
                {pageCopy.addIngredientLabel}
              </Button>
            </Col>
          </LabeledGroup>
        ) : null}
        {error ? (
          <Alert
            severity="error"
            message={error}
          />
        ) : null}
        <Button
          variant="primary"
          accessibilityLabel="Save meal"
          disabled={
            !title.trim() ||
            (selectedRecipes.length === 0 &&
              !(
                onAddIngredient &&
                onIngredientChange &&
                ingredients.some(
                  ingredient => ingredient.name.trim().length > 0,
                )
              )) ||
            isSaving
          }
          onPress={onSubmit}
        >
          {pageCopy.saveMealLabel}
        </Button>
      </FormScreenLayout>
    </BigFooterShell>
  );
};
