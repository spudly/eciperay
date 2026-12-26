import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {FormScreenLayout} from '@spudly/ui/widgets/layout/FormScreenLayout';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextAreaField} from '@spudly/ui/widgets/form/TextAreaField';
import type {FC} from 'react';
import {useState} from 'react';

/**
 * ImportTextPage (#1004, DS #1137 migration): full host copy of the DS page
 * (design-system `main` src/pages/eciperay/ImportTextPage.tsx), inlined
 * into @eciperay/client per the issue's copy-then-fix scope. This replaces
 * the earlier thin delegation wrapper: nothing here imports the page from
 * @spudly/ui — the page code lives in this package.
 */
/**
 * Only its genuinely reused widgets stay behind the @spudly/ui subpath
 * exports (widgets from @spudly/ui/widgets, and BigFooterShell from
 * @spudly/ui/pages, the same split RecipeFormPage (#1017) uses). Dependent
 * views consumed only by this page: none — the page composes no DS views,
 * only widgets (Alert, Button, FormScreenLayout, Text, TextAreaField) and
 * BigFooterShell, all genuinely reused across DS pages, so per step 2 of
 * the issue they stay behind the DS exports.
 */
/**
 * The DS-original deletion (issue step 5) lands in a design-system PR, not
 * here. Host-side adaptations of the copy, per the host lint contract: the
 * component is an FC const arrow, and the page's literal copy lives in the
 * `pageCopy` object below (the MealFormPage idiom) instead of raw JSX text.
 */
/**
 * ImportTextPage (#126, B3c): the import-from-text step — the
 * split view half of Eciperay's `ImportTextView` (the B2
 * audit's page-view disposition). The import flow's steps are
 * separate routes; this step's screen keeps the import
 * mutation and navigation, and this view renders the paste
 * form and reports the submit intent.
 */
/**
 * The textarea state is the documented exception to the
 * controlled-form idiom: the B2 audit delegated "props vs.
 * local state" for this view to B3, and it stays local
 * (proposals on #126) — nothing outside the view reads the
 * text before submit, so the host's contract is the same
 * `onSubmit(text)` the app view has today. The text crosses
 * only at submit, trimmed-check included: the button disables
 * on blank text, as in the app view.
 */
/**
 * #956 adds the one seed the share-target flow needs: the host
 * may pass `initialText` (text shared into the app, eciperay
 * #749) and it seeds the local state at mount. The state still
 * stays local and still crosses only at submit, so the
 * exception above is unchanged — the seed is a starting value,
 * not a controlled value: later prop changes do not rewrite
 * text the user is editing.
 */
/**
 * De-styled for #119: the page renders no layout primitives
 * and sets no styling props. The title is Text's `formTitle`
 * variant (the form-flow title treatment), and the section
 * rhythm is FormScreenLayout's own.
 */

export type ImportTextPageProps = {
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
  /**
   * Optional pre-loaded text (#956): the field starts with this
   * text — e.g. a recipe shared into the app (eciperay #749) —
   * seeded into the local state at mount; the user can edit it
   * before submitting. Omit for the usual empty field.
   */
  initialText?: string;
  /** Whether the text import is in flight; while true, the page renders its loading state. */
  loading?: boolean;
  /** A host-reported failure message, rendered as the page's error alert; null or absent when there is no error. */
  error?: string | null;
  /** Submits the entered recipe text for import, with the field's current text. */
  onSubmit: (text: string) => void;
};

const pageCopy = {
  title: 'Import from text',
  hint: 'Paste a recipe from Word, a web page, or any rich text source.',
  placeholder: 'Paste your recipe here…',
  recipeTextLabel: 'Recipe text',
  importLabel: 'Import',
  importingLabel: 'Importing…',
};

export const ImportTextPage: FC<ImportTextPageProps> = ({
  initialText,
  loading = false,
  error,
  onSubmit,
  footer,
}) => {
  const [text, setText] = useState(initialText ?? '');

  return (
    <BigFooterShell footer={footer}>
      <FormScreenLayout>
        <Text variant="formTitle">{pageCopy.title}</Text>
        <Text variant="hint">{pageCopy.hint}</Text>
        <TextAreaField
          value={text}
          onChangeText={setText}
          placeholder={pageCopy.placeholder}
          accessibilityLabel={pageCopy.recipeTextLabel}
        />
        {error ? <Alert severity="error" message={error} /> : null}
        <Button
          variant="primary"
          disabled={!text.trim() || loading}
          onPress={() => {
            onSubmit(text);
          }}
          accessibilityLabel={pageCopy.importLabel}
        >
          {loading ? pageCopy.importingLabel : pageCopy.importLabel}
        </Button>
      </FormScreenLayout>
    </BigFooterShell>
  );
};
