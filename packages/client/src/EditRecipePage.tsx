import type {FC, ReactNode} from 'react';
import {BigFooterShell, type BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {Text} from '@spudly/ui/widgets/data/Text';

export type EditRecipePageProps = {
  /** The page's content — the composed recipe form this shell frames. */
  children: ReactNode;
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
};

/**
 * EditRecipePage (#998, DS #1137): full host copy of the DS page, inlined
 * into @eciperay/client per Stephen's 2026-12-24 full-copy decision
 * (#1017 / PR #1413 treatment). Replaces the thin delegation wrapper:
 * no page import from @spudly/ui remains, so the DS original can be
 * deleted (step 5, blocked by this) and changes need no DS release.
 */
/**
 * Dependent views: none copied — this page composes only widgets reused
 * across many DS pages, which stay behind @spudly/ui subpath exports:
 * BigFooterShell (+ BigFooterData) from @spudly/ui/pages, and
 * ScreenContainer and Text from @spudly/ui/widgets.
 * Behavior is exactly the DS page's; stories and tests are unchanged.
 */
/**
 * EditRecipePage (#124, B3a): shell half of the edit recipe screen —
 * container and "Edit Recipe" heading around RecipeFormPage (rendered
 * as children; the host owns form state, query, and save mutation).
 * Native scroll ownership (#547): shell uses "content" mode (no
 * ScrollView) so the form's ScrollRegion is the single native scroller.
 */
/** The page's heading, hard-coded in the DS source and carried with the copy. */
const pageTitle = 'Edit Recipe';

export const EditRecipePage: FC<EditRecipePageProps> = ({children, footer}) => {
  return (
    <BigFooterShell footer={footer} scrollMode="content">
      <ScreenContainer>
        <Text variant="heading">{pageTitle}</Text>
        {children}
      </ScreenContainer>
    </BigFooterShell>
  );
};
