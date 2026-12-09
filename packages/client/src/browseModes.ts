/**
 * Own-library browse modes (#794 tranche 3): Categories, A–Z, and By
 * ingredient, applied to the personal area of the browse (own + shared + saved
 * recipes) — discovery is never grouped. These helpers are the
 * grouping/presentation layer over the same filtered lists the search state
 * already returns (search first, then group — the #611/#612 search path is
 * untouched):
 *
 * - `categories`: group by tag. A recipe carrying several tags appears under each
 *   of its tags; a recipe with no tags lands in the caller's untagged section,
 *   last.
 * - `a-z`: group by first letter of the title. The server's
 *   `sort=title&sortDir=asc` (tranche 3) supplies the whole library in
 *   alphabetical order across pages; this helper groups whatever ordered rows
 *   the host has loaded, sorting defensively so a partially loaded list still
 *   groups correctly.
 * - `ingredient`: not a grouping — the host picks a name from
 *   `recipes.listIngredientNames` (the tranche-3 endpoint) and applies it
 *   through the existing `ingredient` list filter, so the mode needs no helper
 *   here.
 *
 * The DS RecipesPage grouped-sections + mode-switcher contract these sections
 * feed is filed as spudly/design-system#1140; until that lands, the hosts keep
 * rendering the flat own list and this module is the tested grouping layer the
 * adoption will consume.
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
    if (last && last.title === key) {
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
