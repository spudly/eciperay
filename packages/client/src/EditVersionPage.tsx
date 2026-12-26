import {BigFooterShell, type BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextField} from '@spudly/ui/widgets/form/TextField';
import {TextLink} from '@spudly/ui/widgets/actions/TextLink';
import type {FC, ReactNode} from 'react';

/**
 * EditVersionPage (#999, DS #1137 migration): full host copy of the DS page
 * (design-system `main` src/pages/eciperay/EditVersionPage.tsx), inlined into
 * @eciperay/client per the issue's copy-then-fix scope. This replaces the
 * earlier thin delegation shell over `@spudly/ui/pages`: nothing here imports
 * the page from @spudly/ui — the page code lives in this package, so the DS
 * original can be deleted (issue step 5, a design-system PR natively
 * blocked_by this issue, not this PR).
 */

/**
 * Dependent views consumed only by this page: none — the page composes only
 * widgets, all genuinely reused across DS pages, so per step 2 of the issue
 * they stay behind the @spudly/ui subpath exports: BigFooterShell
 * (+ BigFooterData) from @spudly/ui/pages, and Alert, TextField,
 * ScreenContainer, Text, and TextLink from @spudly/ui/widgets (the same
 * split RecipeFormPage, #1017 / PR #1413, and RecipeDetailPage, #1016, use).
 * This is the page's ONLY host module, in @eciperay/client, so web's wrapper
 * and native's EditVersionScreen both render it from there.
 */

/**
 * Host lint adaptation (the #1017/#1018 fix-round pattern): the page's copy
 * lives in this `pageCopy` object instead of JSX literals, and the import
 * banner rides Alert's `message` prop instead of raw-text children —
 * rendering and behavior are exactly the DS page's.
 */
const pageCopy = {
  heading: (versionNumber: number) => `Edit Draft (v${versionNumber})`,
  importBanner: (versionNumber: number, parentVersionNumber: number) =>
    `Editing draft (v${versionNumber}) based on imported v${parentVersionNumber}.`,
  notEditableLabel: 'This version can no longer be edited.',
  backLabel: 'Back to recipe',
  editNameLabel: 'Edit name (optional)',
  editNameHint:
    'For version history only — this name is not part of the public recipe.',
};

export type EditVersionPageProps = {
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
  /** Draft version number, rendered in the heading. */
  versionNumber: number;
  /**
   * Host-composed summary of what the draft changes, rendered
   * under the heading when provided.
   */
  changeSummary?: string | null;
  /**
   * Renders the "based on imported vN" banner (the host decides —
   * it knows the creation path and has the parent loaded).
   */
  showImportBanner?: boolean;
  /** Parent version number for the import banner's line. */
  parentVersionNumber?: number;
  /**
   * Optional name for this edit (#964): the version-history
   * label for the new version this draft becomes on save (the
   * host threads it into RecipeVersionInput.changeSummary).
   * Rendered as a field only when onEditNameChange is supplied;
   * hosts that pass neither prop see no field.
   */
  editName?: string;
  /**
   * Change callback for the edit-name field; supplying it is
   * what turns the field on.
   */
  onEditNameChange?: (value: string) => void;
  /** Locked version: renders the not-editable state, no form. */
  notEditable?: boolean;
  /**
   * Back link for the not-editable state (#248: the host
   * composes the recipe URL as an href); the link renders only
   * when the href is provided.
   */
  backHref?: string;
  /** Optional additional content rendered inside the page with the version form. */
  children?: ReactNode;
};

/**
 * EditVersionPage (#124, B3a): the shell half of Eciperay's
 * edit-draft-version screen — the scrolling container, the
 * "Edit Draft (vN)" heading, the imported-draft banner, and the
 * host-composed change summary around the recipe form
 * (RecipeFormPage, rendered by the app host as this page's
 * children — the shell/body split the app screens have).
 */

/**
 * The app screen keeps the version + parent queries and the save
 * mutation. Mirrors the app's EditVersionView shell, including
 * its not-editable state: the error line and the optional back
 * link render instead of the children (the locked version's form
 * never mounts).
 */
export const EditVersionPage: FC<EditVersionPageProps> = (props) => {
  const {
    versionNumber,
    changeSummary,
    showImportBanner = false,
    parentVersionNumber,
    editName,
    onEditNameChange,
    notEditable = false,
    backHref,
    children,
  } = props;

  if (notEditable) {
    return (
      <BigFooterShell footer={props.footer}>
        <ScreenContainer>
          <Text variant="error">{pageCopy.notEditableLabel}</Text>
          {backHref ? (
            <TextLink href={backHref}>{pageCopy.backLabel}</TextLink>
          ) : null}
        </ScreenContainer>
      </BigFooterShell>
    );
  }

  return (
    <BigFooterShell footer={props.footer} scrollMode="content">
      <ScreenContainer>
        <Text variant="heading">{pageCopy.heading(versionNumber)}</Text>
        {showImportBanner && parentVersionNumber !== undefined ? (
          <Alert
            severity="info"
            message={pageCopy.importBanner(versionNumber, parentVersionNumber)}
          />
        ) : null}
        {changeSummary ? <Text variant="hint">{changeSummary}</Text> : null}
        {onEditNameChange ? (
          <>
            <TextField
              id="edit-version-name"
              label={pageCopy.editNameLabel}
              accessibilityLabel={pageCopy.editNameLabel}
              value={editName ?? ''}
              onChangeText={onEditNameChange}
            />
            <Text variant="hint">{pageCopy.editNameHint}</Text>
          </>
        ) : null}
        {children}
      </ScreenContainer>
    </BigFooterShell>
  );
};
