import {useLingui} from '@lingui/react';
import {SwipeShellView} from '@spudly/ui';
import {Pressable, Text, TextInput} from 'react-native';

/**
 * The Recipes list's header search for the native app (#888): the
 * Android header showed only the page title, so the screen's one
 * search state (useRecipeListFilters, via RecipesScreen) had no
 * native field driving it. This host mirrors the mobile pattern
 * Stephen specified from design-system #1066 — a search affordance
 * in the header that expands to a full field:
 *
 * - Collapsed: a labeled "Search" pressable in the header's right
 *   slot (accessibilityRole "button" — an action control, not a
 *   link: it navigates nowhere, it expands the field).
 * - Expanded: a text field occupying the header's title slot,
 *   auto-focused, controlled by the screen's existing search
 *   state, so typing filters the list live through the same
 *   queries the web header search drives — no new search backend.
 *   The DS SwipeShellView is the flex-fill frame the title slot
 *   needs (the #982 pattern: the fill is DS-owned instead of a
 *   host View with an inline flex style, which the repo's
 *   no-page-styling rule bans in app source).
 *
 * Why no DS Button / SearchField: @spudly/ui's package root is
 * pages-only (#298) and exports neither — both are internal DS
 * widgets, so the first version of this host failed typecheck
 * importing them. The collapsing header search itself — the
 * icon toggle, the drawn search glyph, the clear control, the
 * #611 syntax-help trigger, the expand/collapse animation — is
 * owned by design-system #1066; until the DS ships that surface
 * as a root export, this host composes the behavior from React
 * Native primitives (the MealPlanEntryPicker host pattern) with
 * no local styling. When #1066 lands, this host swaps its
 * primitives for the DS surface with no wiring change.
 *
 * Collapse follows #1066's blur rule: when the field loses focus
 * with an empty term it collapses back to the toggle. With a term
 * present the field stays expanded, so the active filter is never
 * hidden from the user; clearing the term and moving focus away
 * collapses it.
 */

type RecipesHeaderSearchToggleProps = {
  /** Expand the header search field. */
  onExpand: () => void;
};

/** The collapsed header search affordance (the header's right slot). */
export const RecipesHeaderSearchToggle = ({
  onExpand,
}: RecipesHeaderSearchToggleProps) => {
  const {i18n} = useLingui();
  const label = i18n._({
    id: 'recipes.headerSearchToggle',
    message: 'Search',
  });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onExpand}
    >
      <Text>{label}</Text>
    </Pressable>
  );
};

type RecipesHeaderSearchFieldProps = {
  /** The screen's one search term, controlled (see RecipesScreen). */
  search: string;
  /** Controlled change out — the screen's existing search state. */
  onSearchChange: (value: string) => void;
  /** Collapse back to the toggle (blur with an empty term). */
  onCollapse: () => void;
};

/** The expanded header search field (the header's title slot). */
export const RecipesHeaderSearchField = ({
  search,
  onSearchChange,
  onCollapse,
}: RecipesHeaderSearchFieldProps) => {
  const {i18n} = useLingui();
  return (
    <SwipeShellView>
      <TextInput
        autoFocus
        value={search}
        onChangeText={onSearchChange}
        placeholder={i18n._({
          id: 'recipes.searchPlaceholder',
          message: 'Search recipes…',
        })}
        accessibilityLabel={i18n._({
          id: 'recipes.searchLabel',
          message: 'Search recipes',
        })}
        onBlur={() => {
          if (search.trim() === '') {
            onCollapse();
          }
        }}
      />
    </SwipeShellView>
  );
};
