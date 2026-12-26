/* eslint-disable test-colocation/exact-base-name -- this file is the directory's first source file, so the rule reports the AppShellPage.banners.stories.tsx companion here; that split stories file carries its own disable with the rationale (#858 tranche 13) */
import type {FC} from 'react';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {OptionCard} from '@spudly/ui/widgets/content/OptionCard';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {Text} from '@spudly/ui/widgets/data/Text';

/**
 * AddRecipeMenuPage (#992, DS #1137 migration; inlined #1119): the add-recipe
 * menu and this page's ONLY host module — it lives in @eciperay/client (#1033)
 * so web's AddPage and native's AddScreen import it from there instead of
 * @spudly/ui.
 * Until #1119 it delegated to the DS-exported page view; @spudly/ui v18 removes
 * the page (DS #1158) and exports its widgets from the package root, so this
 * module carries the full implementation, inlined from the DS v17.2 page source
 * (DS #126, B3c).
 */
/**
 * The options are app data crossing as view-models, each destination as an href
 * (#248); the title is host-owned copy.
 */
const pageTitle = 'Add Recipe';

export type AddRecipeMenuPageOption = {
  label: string;
  description: string;
  /** The option's destination, composed by the host from its route table (#248). */
  href: string;
};

export type AddRecipeMenuPageProps = {
  /**
   * The page footer data (#410): one footer object supplied by the host; see
   * BigFooter.
   */
  footer?: BigFooterData;
  /**
   * The menu's options, in display order: each entry carries the label,
   * description, and destination href for one add-recipe path the page offers.
   */
  options: AddRecipeMenuPageOption[];
};

export const AddRecipeMenuPage: FC<AddRecipeMenuPageProps> = ({
  options,
  footer,
}) => {
  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer variant="padded">
        <Text variant="title">{pageTitle}</Text>
        {options.map(option => (
          <OptionCard
            key={option.href}
            title={option.label}
            description={option.description}
            href={option.href}
          />
        ))}
      </ScreenContainer>
    </BigFooterShell>
  );
};
