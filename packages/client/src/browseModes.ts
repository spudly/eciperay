/**
 * Own-library browse modes (#794 tranche 3): Categories, A-Z, and By
 * ingredient, over the personal area only (discovery is never grouped).
 * Grouping/presentation over the filtered search lists: `categories`
 * groups by tag (multi-tag recipes appear under each; untagged last),
 * `a-z` groups by title's first letter, and `ingredient` needs no helper
 * (host applies the tranche-3 endpoint name via the `ingredient` filter).
 * DS grouped-sections contract: spudly/design-system#1140.
 */
export type RecipeBrowseMode = 'all' | 'categories' | 'a-z' | 'ingredient';

export const RECIPE_BROWSE_MODES: readonly RecipeBrowseMode[] = [
  'all',
  'categories',
  'a-z',
  'ingredient',
];

export type RecipeBrowseSection<T> = {title: string; items: T[]};

type TitledRecipe = {title: string};
type TaggedRecipe = {tags?: readonly {name: string}[] | null};

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const tagNamesOf = (recipe: TaggedRecipe): string[] =>
  [...new Set((recipe.tags ?? []).map(tag => tag.name.trim()))].filter(
    name => name.length > 0,
  );

export const groupRecipesByTag = <T extends TaggedRecipe>(
  recipes: readonly T[],
  untaggedTitle: string,
): RecipeBrowseSection<T>[] => {
  const byTag = new Map<string, T[]>();
  const untagged: T[] = [];
  for (const recipe of recipes) {
    const names = tagNamesOf(recipe);
    if (names.length === 0) {
      untagged.push(recipe);
      continue;
    }
    for (const name of names) {
      const section = byTag.get(name);
      if (section) {
        section.push(recipe);
      } else {
        byTag.set(name, [recipe]);
      }
    }
  }
  const sections = [...byTag.entries()]
    .sort(([a], [b]) => compareText(a.toLowerCase(), b.toLowerCase()))
    .map(([title, items]) => ({title, items}));
  if (untagged.length > 0) {
    sections.push({title: untaggedTitle, items: untagged});
  }
  return sections;
};

const firstLetterKey = (title: string): string => {
  const first = title.trim().charAt(0).toUpperCase();
  return first >= 'A' && first <= 'Z' ? first : '#';
};

export const groupRecipesByFirstLetter = <T extends TitledRecipe>(
  recipes: readonly T[],
): RecipeBrowseSection<T>[] => {
  const sorted = [...recipes].sort((a, b) =>
    compareText(a.title.toLowerCase(), b.title.toLowerCase()),
  );
  const sections: RecipeBrowseSection<T>[] = [];
  for (const recipe of sorted) {
    const key = firstLetterKey(recipe.title);
    const last = sections.at(-1);
    if (last?.title === key) {
      last.items.push(recipe);
    } else {
      sections.push({title: key, items: [recipe]});
    }
  }
  // Non-letter titles group under '#', which sorts before letters in
  // the title sort above; the A–Z view presents it last.
  const hashIndex = sections.findIndex(section => section.title === '#');
  if (hashIndex !== -1 && hashIndex < sections.length - 1) {
    const [hash] = sections.splice(hashIndex, 1);
    if (hash) {
      sections.push(hash);
    }
  }
  return sections;
};

/**
 * Defensively read the persisted browse mode from an untrusted carrier (router
 * location state, #468-style): the mode rides in the same location-state object
 * as the recipe-list filters, under its own key, so a host can persist filters
 * and mode together without either parser knowing about the other. Returns
 * undefined when the carrier holds no usable mode.
 */
export const parseRecipeBrowseMode = (
  carrier: unknown,
): RecipeBrowseMode | undefined => {
  if (
    typeof carrier !== 'object' ||
    carrier === null ||
    Array.isArray(carrier)
  ) {
    return undefined;
  }
  const raw = (carrier as Record<string, unknown>)['recipeBrowseMode'];
  return typeof raw === 'string' &&
    (RECIPE_BROWSE_MODES as readonly string[]).includes(raw)
    ? (raw as RecipeBrowseMode)
    : undefined;
};

/**
 * The DS RecipesPage's browse-mode vocabulary (design-system#1140):
 * identical to the client's except A–Z, which the page calls `az`
 * and the client calls `a-z`. Hosts translate at the page boundary
 * with these two functions so the client's mode value — the one
 * persisted in location state — stays the single canonical spelling.
 */
export type RecipesPageBrowseModeValue =
  | 'all'
  | 'categories'
  | 'az'
  | 'ingredient';

export const recipeBrowseModeToPageValue = (
  mode: RecipeBrowseMode,
): RecipesPageBrowseModeValue => (mode === 'a-z' ? 'az' : mode);

export const recipeBrowseModeFromPageValue = (
  value: RecipesPageBrowseModeValue,
): RecipeBrowseMode => (value === 'az' ? 'a-z' : value);
