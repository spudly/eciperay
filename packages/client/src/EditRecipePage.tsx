import type {FC, ReactNode} from 'react';
import {BigFooterShell, type BigFooterData} from '@spudly/ui/pages';
import {ScreenContainer, Text} from '@spudly/ui/widgets';

export type EditRecipePageProps = {
  /** The page's content — the composed recipe form this shell frames. */
  children: ReactNode;
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
};

/**
 * EditRecipePage (#998, DS #1137 migration): full host copy of the DS page
 * (design-system `main` src/pages/eciperay/EditRecipePage.tsx), inlined into
 * @eciperay/client per the issue's copy-then-fix scope and Stephen's
 * 2026-12-24 decision (full host copies for all delegation-shell pages, the
 * #1017 / PR #1413 treatment). This replaces the earlier thin delegation
 * wrapper: nothing here imports the page from @spudly/ui — the page code
 * lives in this package, so the DS original can be deleted (step 5, a
 * design-system issue natively blocked by this one) and page changes no
 * longer wait on a DS release.
 */
/**
 * Dependent views: this page composes no DS views — only widgets, each
 * genuinely reused across many DS pages, so per the issue's step 2 they all
 * stay behind the @spudly/ui subpath exports, named here per view:
 * - BigFooterShell (+ BigFooterData type) — widgets/content/BigFooter,
 *   imported from @spudly/ui/pages, the same split RecipeDetailPage uses
 * - ScreenContainer — widgets/layout/ScreenContainer, from @spudly/ui/widgets
 * - Text — widgets/data/Text, from @spudly/ui/widgets
 * No dependent view is consumed only by this page, so none copies into
 * the host with it.
 * Behavior is exactly the DS page's; stories and tests are unchanged.
 */
/**
 * EditRecipePage (#124, B3a): the shell half of Eciperay's edit
 * recipe screen — the container and the "Edit Recipe"
 * heading around the recipe form (RecipeFormPage, rendered by the
 * app host as this page's children — the shell/body split the app
 * screens have: the screen's host owns the form state, this page
 * owns the chrome). The app screen keeps the recipe query and the
 * save mutation. Mirrors the app's EditRecipeView shell
 * control-for-control.
 *
 * Native scroll ownership (#547, PR #556 review): the shell is
 * in "content" mode — a bounded frame with no ScrollView of its
 * own — because the composed RecipeFormPage's ScrollRegion is
 * the screen's single native scroller; a default shell here
 * nested that region inside the shell's ScrollView.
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
