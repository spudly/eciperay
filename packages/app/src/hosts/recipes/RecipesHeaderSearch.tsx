import {recipeSearchHelp} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import {Button, SearchField} from '@spudly/ui';
import {View} from 'react-native';

/**
 * The Recipes list's header search for the native app (#888): the
 * Android header showed only the page title, so the screen's one
 * search state (useRecipeListFilters, via RecipesScreen) had no
 * native field driving it. This host mirrors the mobile pattern
 * Stephen specified from design-system #1066 — a search affordance
 * in the header that expands to a full field — using the DS
 * components that exist today:
 *
 * - Collapsed: a DS ghost Button labeled "Search" in the header's
 *   right slot. The DS icon registry has no "search" glyph (its
 *   icon names are the semantic section/action set), so an
 *   icon-only toggle cannot be built from DS parts yet; the
 *   labeled button is the accessible affordance until the DS
 *   ships the collapsing header search (#1066, which also owns
 *   the expand/collapse animation — this host expands instantly).
 * - Expanded: the DS SearchField itself (its drawn search glyph,
 *   clear control, and the #611 syntax-help trigger fed with the
 *   same recipeSearchHelp content the web header passes),
 *   auto-focused, occupying the header's title slot at full width.
 *   It is controlled by the screen's existing search state, so
 *   typing filters the list live through the same queries the web
 *   header search drives — no new search backend.
 *
 * Collapse follows #1066's blur rule: when the field loses focus
 * with an empty term it collapses back to the toggle. With a term
 * present the field stays expanded, so the active filter is never
 * hidden from the user; clearing the term (the field's own clear
 * control) and moving focus away collapses it.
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
  return (
    <Button ghost onPress={onExpand}>
      {i18n._({id: 'recipes.headerSearchToggle', message: 'Search'})}
    </Button>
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
    // The one layout wrapper the header title slot needs: the DS
    // SearchField's `grow` path fills its parent, and the native
    // stack header's title subview is that parent. No visual
    // styling lives here — the field's design is the DS's.
    <View style={{flex: 1}}>
      <SearchField
        grow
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
        searchHelp={recipeSearchHelp}
        onBlur={() => {
          if (search.trim() === '') {
            onCollapse();
          }
        }}
      />
    </View>
  );
};
