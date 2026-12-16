import type {
  RecipesPageDiscoveryItem,
  RecipesPageItem,
  RecipesPageOwnSection,
} from './RecipesPage.js';

/**
 * Story/test fixtures for the migrated RecipesPage (#1018),
 * copied from spudly/design-system `main`
 * (src/pages/eciperay/RecipesPage.stories.tsx): the own
 * section's recipe rows (the retired browse demo's data) and
 * the discovery section's public-catalog items, written out
 * in the page's view-model shapes.
 */

// Ratings ride the view model separately (`rating`), the way
// the app passes its display rating; the subtitle stays
// rating-free. The mix is deliberate: rated rows render their
// stars as the log-cook control, unrated rows (Arroz con
// Pollo, Beef Chili) render the icon-only button. Two rows
// (Arroz con Pollo, Fudgy Brownies) carry the caller-supplied
// shared-with-me badge — they are the recipes someone shared
// with the user; the rest are the user's own creations and
// carry no badge. The shared rows also set `canLogCook` to
// false (cook logs are owner-only), so they render no
// log-cook control — link-only rows.
export const recipesPageOwnItems: RecipesPageItem[] = [
  {
    id: 'tuscan-chicken',
    href: '/recipes/tuscan-chicken',
    title: 'Creamy Tuscan Garlic Chicken',
    subtitle: '4 servings · 30 min · Satiety 60',
    rating: 4.5,
    // This row carries owner warnings — the row renders the
    // small warning indicator beside its title and folds this
    // label into its accessible name.
    warningLabel: 'Has recipe warnings',
  },
  {
    id: 'stuffed-peppers',
    href: '/recipes/stuffed-peppers',
    title: 'Classic Stuffed Peppers',
    subtitle: '6 servings · 45 min · Satiety 72',
    rating: 5,
  },
  {
    id: 'arroz-con-pollo',
    href: '/recipes/arroz-con-pollo',
    title: 'Arroz con Pollo',
    subtitle: '8 servings · 50 min · Satiety 68',
    badgeLabel: 'Shared with you',
    canLogCook: false,
  },
  {
    id: 'fudgy-brownies',
    href: '/recipes/fudgy-brownies',
    title: 'Fudgy Brownies',
    subtitle: '12 servings · 35 min · Satiety 40',
    rating: 3,
    badgeLabel: 'Shared with you',
    canLogCook: false,
  },
  {
    id: 'chicken-tikka',
    href: '/recipes/chicken-tikka',
    title: 'Chicken Tikka Masala',
    subtitle: '4 servings · 40 min · Satiety 64',
    rating: 4,
  },
  {
    id: 'beef-chili',
    href: '/recipes/beef-chili',
    title: 'Beef Chili',
    subtitle: '6 servings · 60 min · Satiety 75',
  },
  {
    id: 'pollo-brasa',
    href: '/recipes/pollo-brasa',
    title: 'Pollo a la Brasa',
    subtitle: '4 servings · 55 min · Satiety 70',
    rating: 4,
  },
];

// The discovery section's fixtures: the public catalog's
// composed subtitle line ("By {author} · {rating} ·
// {satiety}") and permalink hrefs.
export const recipesPageDiscoveryItems: RecipesPageDiscoveryItem[] = [
  {
    id: 'tuscan-chicken',
    title: 'Creamy Tuscan Garlic Chicken',
    subtitle: 'By Maria · ★ 4.5 · Satiety 60',
    href: '/recipe/tuscan-chicken/creamy-tuscan-garlic-chicken',
  },
  {
    id: 'stuffed-peppers',
    title: 'Classic Stuffed Peppers',
    subtitle: 'By Anonymous · ★ 5 · Satiety 72',
    href: '/recipe/stuffed-peppers/classic-stuffed-peppers',
  },
  {
    id: 'arroz-con-pollo',
    title: 'Arroz con Pollo',
    subtitle: 'By Diego · ★ 4 · Satiety 68',
    href: '/recipe/arroz-con-pollo/arroz-con-pollo',
  },
  {
    id: 'fudgy-brownies',
    title: 'Fudgy Brownies',
    subtitle: 'By Priya · ★ 3.5 · Satiety 40',
    href: '/recipe/fudgy-brownies/fudgy-brownies',
  },
  {
    id: 'beef-chili',
    title: 'Beef Chili',
    subtitle: 'By Sam · ★ 4 · Satiety 75',
    href: '/recipe/beef-chili/beef-chili',
  },
];

const itemsById = (ids: string[]): RecipesPageItem[] =>
  ids
    .map((id) => recipesPageOwnItems.find((item) => item.id === id))
    .filter((item): item is RecipesPageItem => item !== undefined);

// Grouped own sections: the host groups its own recipes (here
// by course) and the page renders one heading per group.
export const recipesPageGroupedSections: RecipesPageOwnSection[] = [
  {
    title: 'Mains',
    items: itemsById(['tuscan-chicken', 'stuffed-peppers', 'chicken-tikka']),
  },
  {title: 'Desserts', items: itemsById(['fudgy-brownies'])},
  {title: 'Slow cooker', items: itemsById(['beef-chili'])},
];

// The A–Z browse mode's groups, by first letter.
export const recipesPageLetterSections: RecipesPageOwnSection[] = [
  {title: 'A', items: itemsById(['arroz-con-pollo'])},
  {title: 'B', items: itemsById(['beef-chili', 'fudgy-brownies'])},
  {title: 'C', items: itemsById(['tuscan-chicken', 'chicken-tikka'])},
];

// The ingredient-mode picker's options, as the host's
// ingredient search would return them.
export const recipesPageIngredientOptions = [
  {id: 'chicken', label: 'Chicken'},
  {id: 'garlic', label: 'Garlic'},
  {id: 'chocolate', label: 'Chocolate'},
];
