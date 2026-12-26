import type {FC} from 'react';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {ButtonRow} from '@spudly/ui/widgets/actions/ButtonRow';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {ListItem} from '@spudly/ui/widgets/data/ListItem';
import {MarkableRow} from '@spudly/ui/widgets/data/MarkableRow';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {SectionCard} from '@spudly/ui/widgets/content/SectionCard';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextSkeleton} from '@spudly/ui/widgets/feedback/TextSkeleton';
import {LoadingScope} from '@spudly/ui/contexts/LoadingScope';

/**
 * MealDetailPage (#1010, DS #1137 migration): the meal detail
 * view and its ONLY host module (Stephen, 2026-12-09: one host
 * copy per migrated page) — the full implementation is copied
 * from the DS page source into @eciperay/client so the DS
 * original can be deleted (the migration's step 5) and page
 * changes no longer wait on a DS release. The hosts keep data
 * fetching, nutrition formatting, and navigation.
 */

/**
 * The page's fixed copy, hard-coded in the DS source (where
 * the DS tracked it in its hardCodedCopyBaseline) and carried
 * with the copy: the action labels, the two section titles,
 * the unavailable member's title suffix, and the loading
 * rows' dummy title/subtitle (whose values never render — a
 * loading ListItem renders bones in their place).
 */
const pageCopy = {
  cookLabel: 'Cook meal',
  editLabel: 'Edit',
  recipesTitle: 'Recipes',
  ingredientsTitle: 'Ingredients',
  unavailableSuffix: ' (unavailable)',
  loadingMemberTitle: 'Recipe',
  loadingMemberSubtitle: 'Recipe details',
};

/**
 * MealDetailPage (#125, B3b): a controlled page — the app screen keeps
 * the meal query and navigation; this view renders a meal view-model
 * whose strings are pre-composed app-side (the `nutritionLabel` and
 * each member's `subtitle`). A member whose access was lost renders
 * its "(unavailable)" suffix and does not press. While `loading`
 * (#874), a skeleton mirrors the ready layout with no real content;
 * the ingredients section is omitted — its presence is pending data.
 */

export type MealDetailPageMember = {
  recipeId: string;
  /** The recipe's destination (#248's navigation rule: the row
   * navigates, so it is a link): the host composes it from the
   * recipe id. The row renders as a link carrying this href;
   * an unavailable member's row does not render as a link. */
  href: string;
  title: string;
  /** Pre-composed meta line ("6 servings · 640 cal · 42g
   * protein · satiety 74"); the app composes the servings
   * pluralization and the nutrition summary. */
  subtitle: string;
  /** Access to this recipe was lost: the title gains its
   * "(unavailable)" suffix and the row does not press. */
  isUnavailable?: boolean;
};

type MealDetailPageIngredient = {
  id: string;
  /** The ingredient's name, as the host stores it. */
  name: string;
  /** Pre-composed meta line ("2 cups · 120 cal · 3g protein"):
   * the host composes the quantity/unit line and the nutrition
   * summary, as it does for each member's `subtitle`. */
  subtitle: string;
};

export type MealDetailPageProps = {
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
  /** The meal's title, rendered as the page's heading. */
  title: string;
  /** The meal's notes; omit or pass null to hide the line. */
  notes?: string | null;
  /** The meal's nutrition summary, pre-composed by the
   * app's formatter; omit when the meal has no summary. */
  nutritionLabel?: string | null;
  /** The meal's member recipes, in display order; each renders as one member entry with its ingredients. */
  members: MealDetailPageMember[];
  /** The meal's direct ingredients (#440): ingredients entered
   * on the meal itself, not through a member recipe. A direct
   * ingredient has no destination page, so its row is a plain
   * row — no href, no press — never a link-shaped row without
   * a real link (Stephen's link-naming rule). Omit or pass an
   * empty list and the "Ingredients" section is omitted. */
  ingredients?: MealDetailPageIngredient[];
  /** Loading state (#874): the page renders its skeleton
   * layout (see the header's loading note) and no real meal
   * content. The data props may hold placeholder values in
   * this state — none of them render. */
  loading?: boolean;
  /** The cooking-mode destination (#248: navigation crosses as
   * an href, not a press callback). */
  cookHref: string;
  /** The edit destination (#248). */
  editHref: string;
};

// The dummy skeleton rows for the loading Recipes list
// (#874): exactly 3, from a frozen module-level constant —
// never generated per render (the CheckboxSelectList
// convention). Their values never render (a loading ListItem
// renders bones in their place).
const LOADING_MEMBER_KEYS = ['loading-1', 'loading-2', 'loading-3'] as const;

// The inert press handler the loading skeleton's actions and
// dummy rows carry: inside the LoadingScope they never fire
// (the scope renders them disabled and aria-hidden), but
// Button's and ListItem's press forms require a handler, so
// the skeleton passes this one shared no-op (the DS page
// source inlines the same no-op at each site).
/* v8 ignore start -- never fires: the LoadingScope renders the skeleton's actions and rows inert (disabled, aria-hidden), so no press can reach this handler */
const noopPress = () => {
  /* noop */
};
/* v8 ignore stop */

export const MealDetailPage: FC<MealDetailPageProps> = ({
  title,
  notes,
  nutritionLabel,
  members,
  ingredients,
  cookHref,
  editHref,
  footer,
  loading = false,
}) => {
  if (loading) {
    return (
      <BigFooterShell footer={footer}>
        <ScreenContainer>
          <LoadingScope active>
            <Col gap="xxl">
              <TextSkeleton size="2xl" lines={1} />
              <TextSkeleton size="sm" lines={2} />
              <ButtonRow>
                <Button onPress={noopPress}>{pageCopy.cookLabel}</Button>
                <Button variant="secondary" onPress={noopPress}>
                  {pageCopy.editLabel}
                </Button>
              </ButtonRow>
              <SectionCard title={pageCopy.recipesTitle} loading>
                <Col>
                  {LOADING_MEMBER_KEYS.map((key) => (
                    <ListItem
                      key={key}
                      title={pageCopy.loadingMemberTitle}
                      subtitle={pageCopy.loadingMemberSubtitle}
                      onPress={noopPress}
                      loading
                    />
                  ))}
                </Col>
              </SectionCard>
            </Col>
          </LoadingScope>
        </ScreenContainer>
      </BigFooterShell>
    );
  }
  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer>
        <Col gap="xxl">
          <Text variant="title">{title}</Text>
          {notes ? <Text variant="hint">{notes}</Text> : null}
          {nutritionLabel ? <Text variant="hint">{nutritionLabel}</Text> : null}
          <ButtonRow>
            <Button href={cookHref}>{pageCopy.cookLabel}</Button>
            <Button variant="secondary" href={editHref}>
              {pageCopy.editLabel}
            </Button>
          </ButtonRow>
          <SectionCard title={pageCopy.recipesTitle}>
            <Col>
              {members.map((member) => (
                <ListItem
                  key={member.recipeId}
                  title={member.title}
                  subtitle={member.subtitle}
                  href={member.href}
                  {...(member.isUnavailable
                    ? {isDisabled: true, titleSuffix: pageCopy.unavailableSuffix}
                    : {})}
                />
              ))}
            </Col>
          </SectionCard>
          {ingredients && ingredients.length > 0 ? (
            <SectionCard title={pageCopy.ingredientsTitle}>
              <Col>
                {ingredients.map((ingredient) => (
                  <MarkableRow
                    key={ingredient.id}
                    label={ingredient.name}
                    subtitle={ingredient.subtitle}
                  />
                ))}
              </Col>
            </SectionCard>
          ) : null}
        </Col>
      </ScreenContainer>
    </BigFooterShell>
  );
};
