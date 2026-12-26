import type {FC} from 'react';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {FormScreenLayout} from '@spudly/ui/widgets/layout/FormScreenLayout';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextField} from '@spudly/ui/widgets/form/TextField';

/**
 * ImportUrlPage (#1005, DS #1137 migration): the import-from-URL view —
 * "Import from URL" title, controlled URL field (value/edits cross as props,
 * host reads URL at submit), host error alert, and Import action (disabled on
 * blank URL, loading label in flight; Enter submits like the button). This is
 * the page's ONLY host module, in @eciperay/client, so web's wrapper and
 * native's ImportUrlScreen both render it from there; it carries the full
 * implementation copied from the DS page source, so the DS original can be
 * deleted.
 */
/**
 * The page's fixed copy, hard-coded in the DS source and carried
 * with the copy (the MealFormPage idiom): the title, the field
 * placeholder, and the action labels.
 */
const pageCopy = {
  title: 'Import from URL',
  urlPlaceholder: 'https://example.com/recipe',
  importLabel: 'Import',
  importingLabel: 'Importing…',
};

/**
 * ImportUrlPage (#126, B3c): the import-from-URL step — the
 * split view half of Eciperay's `ImportUrlView` (the B2
 * audit's page-view disposition). The step's screen keeps the
 * URL state, the import mutation, and navigation; this view
 * renders the form and reports the submit intent.
 */
/**
 * Controlled, the form idiom: the URL crosses as a value +
 * change callback (the screen reads it at submit), validation
 * stays app-side, and the one presentation rule the app view
 * encodes — no import on a blank URL — is mirrored in the
 * submit's disabled state.
 */
/**
 * De-styled for #119: the page renders no layout primitives
 * and sets no styling props. The title is Text's `formTitle`
 * variant (the form-flow title treatment), and the section
 * rhythm is FormScreenLayout's own.
 */

export type ImportUrlPageProps = {
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
  /** The controlled value of the URL field. */
  url: string;
  /** Reports each edit to the URL field so the host can update `url`. */
  onUrlChange: (value: string) => void;
  /** Whether the URL import is in flight; while true, the page renders its loading state. */
  loading?: boolean;
  /** A host-reported failure message, rendered as the page's error alert; null or absent when there is no error. */
  error?: string | null;
  /** Submits the entered URL for import. */
  onSubmit: () => void;
};

export const ImportUrlPage: FC<ImportUrlPageProps> = ({
  url,
  onUrlChange,
  loading = false,
  error,
  onSubmit,
  footer,
}) => {
  // Enter in the URL field submits, as the retired web form did —
  // guarded exactly like the Import button (non-blank URL, not
  // already loading), so the two submit paths can never diverge.
  const submitFromField = () => {
    if (url.trim() && !loading) {
      onSubmit();
    }
  };

  return (
    <BigFooterShell footer={footer}>
      <FormScreenLayout>
        <Text variant="formTitle">{pageCopy.title}</Text>
        <TextField
          value={url}
          onChangeText={onUrlChange}
          placeholder={pageCopy.urlPlaceholder}
          onSubmitEditing={submitFromField}
          returnKeyType="go"
        />
        {error ? (
          <Alert
            severity="error"
            message={error}
          />
        ) : null}
        <Button
          variant="primary"
          disabled={!url.trim() || loading}
          onPress={onSubmit}
          accessibilityLabel={pageCopy.importLabel}
        >
          {loading ? pageCopy.importingLabel : pageCopy.importLabel}
        </Button>
      </FormScreenLayout>
    </BigFooterShell>
  );
};
