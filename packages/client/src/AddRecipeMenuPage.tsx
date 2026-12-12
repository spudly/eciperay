/* eslint-disable test-colocation/exact-base-name -- this file is the directory's first source file, so the rule reports the AppShellPage.banners.stories.tsx companion here; that split stories file carries its own disable with the rationale (#858 tranche 13) */
import {
  BigFooterShell,
  type BigFooterData,
  OptionCard,
  ScreenContainer,
  Text,
} from '@spudly/ui';

/**
 * AddRecipeMenuPage (#992, DS #1137 migration; inlined #1119): the add-recipe
 * menu. This is the page's ONLY host module (Stephen, 2026-12-09: one host copy
 * per migrated page) — it lives in @eciperay/client (#1033, the shared package
 * both hosts already depend on), with its fixtures, stories, and test beside
 * it, once. There is no second copy in either host package: web's AddPage and
 * native's AddScreen both import this module from @eciperay/client instead of
 * importing the page from @spudly/ui directly.
 *
 * Until #1119 this module delegated to the DS-exported page view, because
 * @spudly/ui exported pages only and the widgets this page composes lived at
 * internal DS paths. @spudly/ui v18 removes the page (DS #1158) and exports the
 * widgets from the package root (DS #1150 + the #1162/#1164 host-inlining
 * tranche), so this module now carries the full implementation — inlined from
 * the DS v17.2 page source (DS #126, B3c: the split view half of Eciperay's
 * `AddRecipeMenuView`), composed from the v18 root exports — in this same
 * single host module. The options are app data (labels, descriptions, and
 * destinations are the app's route table), so they cross as view-models; each
 * option navigates, so its destination crosses as an href (#248's navigation
 * rule) and the option card renders as a link. Behavior is exactly the DS
 * page's.
 *
 * The title is host-owned copy now: it was the voice object's
 * `addRecipeMenuPage.title` slot, which @spudly/ui v18 removes from the Voice
 * type along with the page, so the string lives here with the page it titles.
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

export function AddRecipeMenuPage({options, footer}: AddRecipeMenuPageProps) {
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
}
