import type {FC, ReactNode} from 'react';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {Text} from '@spudly/ui/widgets/data/Text';
import {useVoice} from '@spudly/ui/voice/Voice';

export type ManualEntryPageProps = {
  /** The page's content — the composed recipe form this shell frames. */
  children: ReactNode;
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
};

/**
 * ManualEntryPage (#1008, DS #1137 migration): full host copy of the DS page
 * (design-system `main` src/pages/eciperay/ManualEntryPage.tsx), inlined into
 * @eciperay/client per the issue's copy-then-fix scope. This replaces the
 * earlier thin delegation wrapper: nothing here imports the page from
 * @spudly/ui — the page code lives in this package, and only its genuinely
 * reused widgets stay behind the @spudly/ui subpath exports.
 */
/**
 * Dependent views consumed only by this page: none — the page composes only
 * BigFooterShell (from @spudly/ui/pages, the same split RecipeFormPage
 * (#1017) uses), ScreenContainer and Text (from @spudly/ui/widgets), and
 * useVoice (from @spudly/ui/voice), all genuinely reused across DS pages,
 * so per step 2 of the issue they stay behind the DS subpath exports.
 * The DS-original deletion (issue step 5) lands in a design-system PR
 * under design-system #1297, not here.
 */
/**
 * ManualEntryPage (#124, B3a): the shell half of Eciperay's
 * manual recipe creation screen — the container and
 * the heading around the recipe form (read from the
 * voice object, #539)
 * (RecipeFormPage, rendered by the app host as this page's
 * children — the shell/body split the app screens have).
 */
/**
 * The app screen keeps the create mutation and the post-create
 * image upload. Mirrors the app's ManualEntryView shell
 * control-for-control.
 */
/**
 * Native scroll ownership (#547, PR #556 review): the shell is
 * in "content" mode — a bounded frame with no ScrollView of its
 * own — because the composed RecipeFormPage's ScrollRegion is
 * the screen's single native scroller; a default shell here
 * nested that region inside the shell's ScrollView.
 */
export const ManualEntryPage: FC<ManualEntryPageProps> = ({children, footer}) => {
  const voice = useVoice();
  return (
    <BigFooterShell footer={footer} scrollMode="content">
      <ScreenContainer>
        <Text variant="heading">{voice.manualEntryPage.heading}</Text>
        {children}
      </ScreenContainer>
    </BigFooterShell>
  );
};
