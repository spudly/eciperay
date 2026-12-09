import {useLingui} from '@lingui/react';
import {useRef, useState} from 'react';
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
 *   The field renders directly in the title slot: @spudly/ui 17
 *   removed the SwipeShellView root export (DS #1046), and the
 *   navigation header's own title container already provides the
 *   flex-fill frame the slot needs, so no host wrapper remains
 *   (v17 adoption for #891, the CookingModeParts precedent).
 *
 * Why no DS Button / SearchField: @spudly/ui's package root is
 * pages-only (#298) and exports neither — both are internal DS
 * widgets, so the first version of this host failed typecheck
 * importing them. The collapsing header search itself — the
 * icon toggle, the drawn search glyph, the clear control, the
 * #611 syntax-help trigger, the expand/collapse animation — is
 * owned by design-system #1066; until the DS ships that surface
 * as a root export, this host composes the behavior from React
 * Native primitives (the former meal-plan entry picker host pattern) with
 * no local styling. When #1066 lands, this host swaps its
 * primitives for the DS surface with no wiring change.
 *
 * Collapse follows #1066's blur rule: when the field loses focus
 * with an empty term it collapses back to the toggle. With a term
 * present the field stays expanded, so the active filter is never
 * hidden from the user; clearing the term and moving focus away
 * collapses it.
 *
 * The blur must be a GENUINE one (#949): on Android, expanding the
 * field swaps the native-stack header's title slot, and the header
 * remount makes the auto-focused field report a blur in the same
 * beat as the expansion — before focus ever landed, or immediately
 * after it did. Collapsing on that blur made tapping "Search"
 * flash the field open and instantly shut it again, so search
 * never opened. A blur only collapses the field when the field
 * has actually held focus AND the blur arrives after the
 * expansion grace window below; the expansion's own blur fails
 * one or both checks and is ignored, while a user who focused the
 * field and later moves focus away with an empty term still
 * collapses it on the next blur.
 */

/**
 * How long after the field mounts a blur is treated as part of the
 * expansion itself (the native header's remount/autoFocus churn,
 * #949) rather than the user genuinely moving focus away.
 */
const EXPANSION_BLUR_GRACE_MS = 1000;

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
  // #949: whether this field instance has ever genuinely held
  // focus, and when it mounted (the expansion moment). Both guard
  // the blur-collapse below against the expansion's own blur.
  const hasFocusedRef = useRef(false);
  const [mountedAt] = useState(() => Date.now());
  return (
    <TextInput
      autoFocus
      value={search}
      onChangeText={onSearchChange}
      onFocus={() => {
        hasFocusedRef.current = true;
      }}
      placeholder={i18n._({
        id: 'recipes.searchPlaceholder',
        message: 'Search recipes…',
      })}
      accessibilityLabel={i18n._({
        id: 'recipes.searchLabel',
        message: 'Search recipes',
      })}
      onBlur={() => {
        if (search.trim() !== '') {
          return;
        }
        // #949: ignore the expansion's own blur — one that arrives
        // before focus ever landed, or within the grace window of
        // the field mounting (the native header remount churn).
        // Only a genuine move of focus away collapses the field.
        if (!hasFocusedRef.current) {
          return;
        }
        if (Date.now() - mountedAt < EXPANSION_BLUR_GRACE_MS) {
          return;
        }
        onCollapse();
      }}
    />
  );
};
