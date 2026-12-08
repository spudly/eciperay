import {PGlite} from '@electric-sql/pglite';
import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm';

import {
  GOLDEN_RECIPES,
  GOLDEN_SEARCH_CASES,
} from '../../test/fixtures/searchGoldenSet.js';

import {
  buildSearchQuerySql,
  filterBindValues,
  parseRecipeListFilterParams,
  relevanceScoreSql,
} from './listFilterParams.js';
import {buildListRecipesSql} from './sqlConstants.js';

/**
 * Golden-set guard for recipe search (#841).
 *
 * The golden corpus (src/test/fixtures/searchGoldenSet.ts) runs through
 * the EXACT list-query pipeline the /recipes handler uses — the real
 * parser, the real SQL builders, and a real Postgres (PGlite) with the
 * real pg_trgm extension — never a mock of `similarity()`. Any future
 * fuzzy/threshold change must keep every case green: expected hits stay
 * in, and the known non-matches from #827 (salt-only recipes matching
 * "salmon", lime/melon matching "lemon") stay out.
 *
 * The schema below is the subset of columns the list SQL reads; column
 * names and the join shape mirror the production tables.
 */
const SCHEMA_SQL = `
create extension if not exists pg_trgm;
create table recipes (
  id uuid primary key,
  user_id uuid not null,
  visibility text not null,
  slug text,
  content_revision integer,
  cloned_from_recipe_id uuid,
  star_rating double precision,
  active_version_id uuid
);
create table recipe_versions (
  id uuid primary key,
  version_number integer,
  title text not null,
  description text,
  servings double precision,
  yield_text text,
  prep_time_min integer,
  cook_time_min integer,
  total_time_min integer,
  image_url text,
  source_url text,
  created_via text,
  created_at timestamptz,
  updated_at timestamptz,
  calories double precision,
  protein_g double precision,
  carbs_g double precision,
  fat_g double precision,
  fiber_g double precision,
  sugar_g double precision,
  sodium_mg double precision,
  prepared_weight_g double precision,
  satiety_score double precision,
  nutrition_status text,
  nutrition_disclaimer text,
  nutrition_updated_at timestamptz
);
create table ingredients (
  id uuid primary key,
  recipe_version_id uuid not null,
  name text not null
);
create table tags (id uuid primary key, name text not null, color text);
create table recipe_tags (
  recipe_version_id uuid not null,
  tag_id uuid not null
);
create table recipe_ratings (recipe_id uuid not null, stars double precision);
`;

const USER_ID = '00000000-0000-4000-8000-0000000000ff';
const uuid = (n: number): string =>
  `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;

const keyByTitle = new Map(GOLDEN_RECIPES.map(r => [r.title, r.key]));

let db: PGlite;

beforeAll(async () => {
  db = new PGlite({extensions: {pg_trgm}});
  await db.exec(SCHEMA_SQL);
  const tagIds = new Map<string, string>();
  let tagSeq = 9000;
  for (const tagName of new Set(GOLDEN_RECIPES.flatMap(r => r.tags))) {
    tagSeq += 1;
    tagIds.set(tagName, uuid(tagSeq));
    await db.query('insert into tags (id, name, color) values ($1, $2, $3)', [
      uuid(tagSeq),
      tagName,
      null,
    ]);
  }
  let ingredientSeq = 5000;
  for (const [index, recipe] of GOLDEN_RECIPES.entries()) {
    const recipeId = uuid(index * 2 + 1);
    const versionId = uuid(index * 2 + 2);
    await db.query(
      `insert into recipes
         (id, user_id, visibility, slug, content_revision,
          cloned_from_recipe_id, star_rating, active_version_id)
       values ($1, $2, 'private', $3, 1, null, null, $4)`,
      [recipeId, USER_ID, recipe.key, versionId],
    );
    await db.query(
      `insert into recipe_versions
         (id, version_number, title, description, servings, prep_time_min,
          cook_time_min, image_url, source_url, created_via, created_at,
          updated_at)
       values ($1, 1, $2, $3, 4, 10, 20, null, null, 'manual',
               '2024-01-01T00:00:00Z', $4)`,
      [
        versionId,
        recipe.title,
        recipe.description,
        // Distinct updated_at per recipe keeps list ordering deterministic.
        `2024-01-${(index + 1).toString().padStart(2, '0')}T00:00:00Z`,
      ],
    );
    for (const name of recipe.ingredients) {
      ingredientSeq += 1;
      await db.query(
        'insert into ingredients (id, recipe_version_id, name) values ($1, $2, $3)',
        [uuid(ingredientSeq), versionId, name],
      );
    }
    for (const tagName of recipe.tags) {
      await db.query(
        'insert into recipe_tags (recipe_version_id, tag_id) values ($1, $2)',
        [versionId, tagIds.get(tagName) ?? ''],
      );
    }
  }
}, 120_000);

afterAll(async () => {
  await db.close();
});

/** Run one search through the handler's exact SQL pipeline. */
const runGoldenSearch = async (search: string): Promise<string[]> => {
  const params = parseRecipeListFilterParams({query: {search}});
  if (params.sort === 'invalid' || params.sortDir === 'invalid') {
    throw new Error(`golden query did not parse: ${search}`);
  }
  const baseValues = [
    USER_ID,
    params.limit,
    params.offset,
    ...filterBindValues(params),
  ];
  const searchQuerySql = buildSearchQuerySql(
    params.searchQuery,
    baseValues.length + 1,
    'mine',
  );
  const relevance = relevanceScoreSql(
    params.searchQuery,
    baseValues.length + searchQuerySql.values.length + 1,
  );
  const result = await db.query<{title: string}>(
    buildListRecipesSql(
      params.sort,
      params.sortDir,
      searchQuerySql.sql,
      relevance.sql,
    ),
    [...baseValues, ...searchQuerySql.values, ...relevance.values],
  );
  return result.rows.map(row => keyByTitle.get(row.title) ?? row.title);
};

describe('search golden set (#841)', () => {
  test.each(GOLDEN_SEARCH_CASES)(
    '$query — $note',
    async goldenCase => {
      const keys = await runGoldenSearch(goldenCase.query);
      // Known non-matches first, so a regression names the artifact.
      expect(keys.filter(key => goldenCase.excluded.includes(key))).toEqual(
        [],
      );
      // The result set is exactly the expected hits — nothing more.
      expect([...keys].sort()).toEqual([...goldenCase.expected].sort());
    },
    30_000,
  );
});
