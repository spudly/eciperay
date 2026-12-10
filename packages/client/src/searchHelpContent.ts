import type {AppShellPageSearch} from './AppShellPage.js';

/**
 * The recipe search-syntax help content (#806): the #611 grammar as
 * host-supplied data for the header search's inline help trigger
 * (DS #973 — `AppTopBarSearch.searchHelp`). The DS owns the popover's
 * rendering; this is the eciperay search language described as data,
 * shared by every host that renders the shell search (the web host
 * imports it from here; the SSR builder mirrors it, as it mirrors the
 * shell's other data).
 */
export const recipeSearchHelp: NonNullable<AppShellPageSearch['searchHelp']> =
  {
    label: 'Search syntax',
    title: 'Search syntax',
    intro:
      'Combine plain words with qualifiers — every term must match.',
    entries: [
      {
        syntax: 'chicken',
        description: 'Matches the title, description, or an ingredient.',
      },
      {
        syntax: '"chicken soup"',
        description: 'Exact phrase, words in order.',
      },
      {
        syntax: 'title:soup',
        description: 'Search titles only. Also desc:, ingredient:, tag:.',
      },
      {
        syntax: 'tag:dinner,quick',
        description: 'Has either tag (comma means or).',
      },
      {
        syntax: '-ingredient:peanuts',
        description: 'Exclude a word or qualifier.',
      },
      {
        syntax: 'is:public',
        description: 'Limit by scope: public, shared, or mine.',
      },
      {
        syntax: 'calories:<600',
        description:
          'Numeric comparison — also rating:, protein:, satiety: with >, >=, <, <=.',
      },
    ],
  };
