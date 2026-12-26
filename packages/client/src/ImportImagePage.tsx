import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {FormScreenLayout} from '@spudly/ui/widgets/layout/FormScreenLayout';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextSkeleton} from '@spudly/ui/widgets/feedback/TextSkeleton';
import type {FC} from 'react';

/**
 * ImportImagePage (#1002, DS #1137 migration): full host copy of the DS page
 * (design-system `main` src/pages/eciperay/ImportImagePage.tsx), inlined
 * into @eciperay/client per the issue's copy-then-fix scope. This replaces
 * the earlier thin delegation wrapper: nothing here imports the page from
 * @spudly/ui — the page code lives in this package.
 */
/**
 * Only its genuinely reused widgets stay behind the @spudly/ui subpath
 * exports (widgets from @spudly/ui/widgets, and BigFooterShell from
 * @spudly/ui/pages, the same split RecipeFormPage (#1017) uses). Dependent
 * views consumed only by this page: none — the page composes no DS views,
 * only widgets (Alert, Button, FormScreenLayout, Text, TextSkeleton) and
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
 * ImportImagePage (#126, B3c): the import-from-image step — the split view
 * half of Eciperay's `ImportImageView` (the B2 audit's page-view
 * disposition). Both buttons are bare intents: the camera/library picker
 * invocation is native business logic and stays app-side (the B3a
 * image-picking decision applied to import — the DS receives no picker
 * library and no picked file). The step's screen keeps the pickers, the
 * import mutation, and navigation.
 */
/**
 * De-styled for #119: the page renders no layout primitives and sets no
 * styling props. The title is Text's `formTitle` variant, and the section
 * rhythm is FormScreenLayout's own.
 */
/**
 * Loading (#996): while the host's import runs, the page shows a one-line
 * text skeleton where the importing status used to render as plain muted
 * text — Stephen's direction was a skeleton or spinner treatment, and the
 * skeleton family is the DS's page-loading pattern (#278); the buttons'
 * disabled state still carries that the import is in flight.
 */

export type ImportImagePageProps = {
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
  /** Whether an import is in flight; while true, the page shows its loading skeleton and the pick actions are disabled. */
  loading?: boolean;
  /** A host-reported failure message, rendered as the page's error alert; null or absent when there is no error. */
  error?: string | null;
  /** Opens the camera so the user can photograph a recipe to import; when omitted, no camera action renders. */
  onPickCamera?: () => void;
  /** Opens the photo library so the user can pick a recipe image to import; when omitted, no library action renders. */
  onPickLibrary?: () => void;
  /**
   * The duplicate-override intent (#438 Part 3): when the import hit an
   * existing recipe and the host offers the "Import anyway" override, it
   * passes this callback and the button renders inside the page's own
   * stack — the host used to compose that one Button itself under the page
   * (the audit's Button coverage row for the import screen). The duplicate
   * detection and the override import stay host-side.
   */
  onImportAnyway?: () => void;
};

const pageCopy = {
  title: 'Import from Image',
  takePhotoLabel: 'Take Photo',
  chooseFromLibraryLabel: 'Choose from Library',
  importAnywayLabel: 'Import anyway',
};

export const ImportImagePage: FC<ImportImagePageProps> = ({
  loading = false,
  error,
  onPickCamera,
  onPickLibrary,
  onImportAnyway,
  footer,
}) => {
  return (
    <BigFooterShell footer={footer}>
      <FormScreenLayout>
        <Text variant="formTitle">{pageCopy.title}</Text>
        <Button
          variant="primary"
          disabled={loading}
          onPress={() => {
            onPickCamera?.();
          }}
          accessibilityLabel={pageCopy.takePhotoLabel}
        >
          {pageCopy.takePhotoLabel}
        </Button>
        <Button
          variant="secondary"
          disabled={loading}
          onPress={() => {
            onPickLibrary?.();
          }}
        >
          {pageCopy.chooseFromLibraryLabel}
        </Button>
        {loading ? <TextSkeleton lines={1} size="sm" /> : null}
        {error ? <Alert severity="error" message={error} /> : null}
        {onImportAnyway ? (
          <Button variant="primary" disabled={loading} onPress={onImportAnyway}>
            {pageCopy.importAnywayLabel}
          </Button>
        ) : null}
      </FormScreenLayout>
    </BigFooterShell>
  );
};
