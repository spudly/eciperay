import {
  BigFooterShell,
  OptionCard,
  ScreenContainer,
  Text,
  useVoice,
  type BigFooterData,
} from '@spudly/ui';

/**
 * AddRecipeMenuPage (#992, DS #1137 migration): the add-recipe menu,
 * copied from spudly/design-system `main`
 * (src/pages/eciperay/AddRecipeMenuPage.tsx) — copy-then-fix, behavior
 * preserved. The options are app data (labels, descriptions, and
 * destinations are the app's route table), so they cross as
 * view-models; each option navigates, so its destination crosses as
 * an href (#248's navigation rule) and the option card renders as a
 * link. The page renders no layout primitives and sets no styling
 * props: the title takes Text's `title` variant (xl bold, level-1
 * heading semantics), the options render through OptionCard's href
 * form, and the section rhythm is ScreenContainer's own.
 */

export type AddRecipeMenuPageOption = {
  label: string;
  description: string;
  /** The option's destination, composed by the host from its
   * route table (#248). */
  href: string;
};

export type AddRecipeMenuPageProps = {
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
  options: AddRecipeMenuPageOption[];
};

export function AddRecipeMenuPage({options, footer}: AddRecipeMenuPageProps) {
  const voice = useVoice();
  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer variant="padded">
        <Text variant="title">{voice.addRecipeMenuPage.title}</Text>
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
