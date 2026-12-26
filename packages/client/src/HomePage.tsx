import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import {RecipeRow} from '@spudly/ui/pages/shared/recipeRow';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import type {RecipeRowItem} from '@spudly/ui/pages/shared/recipeRow';
import {LoadingScope} from '@spudly/ui/contexts/LoadingScope';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {CenteredText} from '@spudly/ui/widgets/content/CenteredText';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {LoadingCardRow} from '@spudly/ui/widgets/feedback/LoadingCardRow';
import {RatingForm} from '@spudly/ui/widgets/form/RatingForm';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {Text} from '@spudly/ui/widgets/data/Text';
import {Thumbnail} from '@spudly/ui/widgets/data/Thumbnail';
import type {FC} from 'react';

/**
 * HomePage (#1001, DS #1137 migration): full host copy of the DS page
 * (design-system `main` src/pages/eciperay/HomePage.tsx), inlined into
 * @eciperay/client per the issue's copy-then-fix scope. This replaces the
 * earlier thin delegation wrapper over @spudly/ui/pages: nothing here
 * imports the page from @spudly/ui — the page code lives in this package,
 * and only its genuinely reused widgets, views, and contexts stay behind
 * the @spudly/ui subpath exports. This is the page's ONLY host module, so
 * native's HomeScreen renders it from @eciperay/client (web's `/` route
 */
/**
 * renders the unified landing page since #832).
 * Dependent views, per issue step 2: RecipeRow (DS src/pages/shared/
 */
/**
 * recipeRow.tsx) is genuinely reused — RecipesPage renders the same row —
 * so it stays behind @spudly/ui/pages, with RecipeRowItem aliased to
 * HomePageRecipe below so the two pages' rows cannot drift. BigFooterShell
 * stays behind @spudly/ui/pages; Button, CenteredText, Col, LoadingCardRow,
 * RatingForm, ScreenContainer, Text, and Thumbnail are genuinely reused
 * widgets and stay behind @spudly/ui/widgets; LoadingScope is a genuinely
 * reused context and stays behind @spudly/ui/contexts. No dependent view
 * is consumed only by this page, so none copies into the host. The
 */
/**
 * DS-original deletion (issue step 5) lands in a design-system PR, not here.
 */

/**
 * HomePage (#126, B3c): the home view — the split view half
 * of Eciperay's `HomeView` (the B2 audit's page-view
 * disposition). The screen keeps the recently-viewed query,
 * the delete mutation and its confirmation, and navigation;
 * this view renders the chrome and the list states.
 *
 */
/**
 * Loading (#278, tranche 4): the centered-Spinner pattern is
 * deleted — while `loading`, the page keeps its real frame
 * (title, subtitle, and the three navigation actions, which
 * need no data) and the list region renders skeleton rows:
 */
/**
 * exactly 3 dummy rows, each a card holding title and subtitle
 * bones at the loaded rows' text sizes, inside a LoadingScope.
 * The dummy rows are the page's own composition in the shared
 * row's card shape. The list Col imposes no gap of its own and
 * the loaded rows carry the list's rhythm in themselves (each
 * row renders with its $3 bottom separation), so each dummy
 * row's wrapper carries the same $3 bottom padding — without
 * it the skeleton cards stack flush, borders touching, where
 */
/**
 * the loaded list is separated.
 *
 */
/**
 * The copy crosses as props: the strings are the app's
 * content constants (shared with the web mirror), so the host
 * passes them in rather than the DS baking in app copy.
 *
 * Rows (#657): the page renders the shared recipe row itself
 * (recipeRow.tsx — the same row RecipesPage's own section
 * renders), so Home's recently-viewed cards are identical to
 * the browse cards: a link row with the RatingStars log-cook
 */
/**
 * control, no Delete control and no "Log cook" text button.
 * The host supplies only the item data, the hrefs, and the
 */
/**
 * `onLogCookPress` callback (the cook-log mutation itself
 * stays app-side). The page keys the rows by the view-model's
 * `id` and owns the surrounding states: while `loading` the
 * list region renders its skeleton rows (see the loading note
 * above), and an empty list renders the host's empty message.
 *
 */
/**
 * De-styled for #119: the page composes DS components only —
 * the whole screen stacks in a Col at gap xxl at its uniform
 * rhythm (the bespoke per-block separations the wrappers
 * carried are gone; the loading and empty states no longer
 */
/**
 * add their own extra top offset either), the title keeps
 * its pinned `heading` treatment (the pageTitleHeadings
 * exception) and the section title its `subheading` variant,
 * the subtitle and empty message render through CenteredText,
 * the three actions stack in a Col at gap m, and the host's
 * rows stack in a plain Col, which imposes no gap of its own —
 * each row keeps the rhythm it renders with. This page is
 * the pinned exception to the `title` variant (its title is
 */
/**
 * a hero heading, not a screen title).
 */

/** One recently-viewed recipe row's view-model: the shared
 * recipe-row item (see recipeRow.tsx, #657) — aliased here so
 * HomePage's rows and RecipesPage's rows cannot drift. */
export type HomePageRecipe = RecipeRowItem;

/** The cook-log form's submit view-model (#930, following the
 * #687 pattern on RecipesPage/RecipeDetailPage and its
 * CookingModePage extension in #871). */
export type HomePageCookLogFormValues = {
  rating: 1 | 2 | 3 | 4 | 5 | null;
  notes: string | null;
};

/** The open row's cook-log form (#930): the row it belongs to
 * plus the form's intents, as data. The page renders the DS
 * RatingForm (light variant) as that row's accessory; the host
 * supplies only data and handlers — no host-rendered form UI —
 * so eciperay's Home surfaces can retire their local cook-log
 * forms. */
export type HomePageCookLogForm = {
  /** The recently-viewed row the form is expanded under. */
  recipeId: string;
  onSubmit: (values: HomePageCookLogFormValues) => void;
  onSkip: () => void;
  isPending: boolean;
  /** Defaults to the voice object's ratingForm title (#539). */
  title?: string;
  /** Defaults to the voice object's ratingForm notesPlaceholder (#539). */
  notesPlaceholder?: string;
  /** Defaults to the voice object's ratingForm secondaryLabel (#539). */
  secondaryLabel?: string;
};

export type HomePageProps = {
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
  /**
   * Photography-led lead image (#852): a host-supplied image URL
   * rendered as the hero `Thumbnail` above the title, following
   * RecipeDetailPage's pattern. Absent or null, nothing renders
   * in the lead slot and the page stays text-led as before — no
   * placeholder art is baked into the design system (Stephen's
   * approved option 1 for #852).
   */
  leadImageUrl?: string | null;
  /** Accessible name for the lead image; absent, it is decorative. */
  leadImageAccessibilityLabel?: string;
  /** The home page's heading text. */
  title: string;
  /** The supporting line rendered under the heading. */
  subtitle: string;
  /** Label for the browse-recipes action, which navigates to `browseHref`. */
  browseLabel: string;
  /** Label for the add-recipe action, which navigates to `addHref`. */
  addLabel: string;
  /** Label for the shared-with-me action, which navigates to `sharedWithMeHref`. */
  sharedWithMeLabel: string;
  /** Heading for the recipes list section. */
  recipesTitle: string;
  /** Message rendered in place of the list when `recipes` is empty. */
  emptyMessage: string;
  /** The recipes to list, in display order; each entry renders as one row. */
  recipes: HomePageRecipe[];
  /** Log-cook callback, with the RecipesPage semantics: pressing
   * a row's stars fires it with the recipe's id; absent, no
   * log-cook control renders. The mutation stays app-side. */
  onLogCookPress?: (recipeId: string) => void;
  /** The expanded row's cook-log form (#930), following the
   * #687 pattern: while a form is open for a row, the page
   * renders the DS RatingForm as that row's accessory (which
   * replaces the row's star log-cook control). Absent or null,
   * no form renders. */
  cookLogForm?: HomePageCookLogForm | null;
  /** Whether the host is still loading the recipes; while true, the page renders skeleton rows instead of the list. */
  loading?: boolean;
  /** Navigation destinations (#248: navigation crosses as hrefs,
   * not press callbacks); the host composes them from its routes. */
  browseHref: string;
  /** The add-recipe destination (#248: navigation crosses as an href, composed by the host from its routes). */
  addHref: string;
  /** The shared-with-me destination (#248: navigation crosses as an href, composed by the host from its routes). */
  sharedWithMeHref: string;
};

// The dummy skeleton rows for the loading list (#278): exactly
// 3, from a frozen module-level constant — never generated per
// render (the CheckboxSelectList convention).
const LOADING_ROW_KEYS = ["loading-1", "loading-2", "loading-3"] as const;

export const HomePage: FC<HomePageProps> = ({
  leadImageUrl,
  leadImageAccessibilityLabel,
  title,
  subtitle,
  browseLabel,
  addLabel,
  sharedWithMeLabel,
  recipesTitle,
  emptyMessage,
  recipes,
  onLogCookPress,
  cookLogForm,
  loading = false,
  browseHref,
  addHref,
  sharedWithMeHref,
  footer,
}: HomePageProps) => {
  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer>
        <Col gap="xxl">
          {leadImageUrl ? (
            <Thumbnail
              variant="hero"
              src={leadImageUrl}
              {...(leadImageAccessibilityLabel
                ? { accessibilityLabel: leadImageAccessibilityLabel }
                : {})}
            />
          ) : null}
          <Text variant="heading">{title}</Text>
          <CenteredText muted>{subtitle}</CenteredText>
          <Col gap="m">
            <Button variant="primary" href={browseHref}>
              {browseLabel}
            </Button>
            {/* Secondary actions take the accent variant (#852):
                under Warm Harvest that is the brief's sage accent,
                its secondary-action role. */}
            <Button variant="accent" href={addHref}>
              {addLabel}
            </Button>
            <Button variant="accent" href={sharedWithMeHref}>
              {sharedWithMeLabel}
            </Button>
          </Col>
          <Text variant="subheading">{recipesTitle}</Text>
          {loading ? (
            <LoadingScope active>
              <Col>
                {LOADING_ROW_KEYS.map((key) => (
                  <LoadingCardRow key={key} />
                ))}
              </Col>
            </LoadingScope>
          ) : recipes.length === 0 ? (
            <CenteredText>{emptyMessage}</CenteredText>
          ) : (
            <Col>
              {recipes.map((recipe) => {
                const accessory =
                  cookLogForm?.recipeId === recipe.id ? (
                    <RatingForm
                      variant="light"
                      onSubmit={cookLogForm.onSubmit}
                      onSkip={cookLogForm.onSkip}
                      isPending={cookLogForm.isPending}
                      title={cookLogForm.title}
                      notesPlaceholder={cookLogForm.notesPlaceholder}
                      secondaryLabel={cookLogForm.secondaryLabel}
                    />
                  ) : null;
                return (
                  <RecipeRow
                    key={recipe.id}
                    item={recipe}
                    onLogCookPress={onLogCookPress}
                    accessory={accessory}
                  />
                );
              })}
            </Col>
          )}
        </Col>
      </ScreenContainer>
    </BigFooterShell>
  );
};
