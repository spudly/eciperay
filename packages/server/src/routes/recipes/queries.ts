import type {RecipeInput} from '@eciperay/types';

import {query as defaultQuery} from '../../db/query.js';

export {
  GET_RECIPE_DETAIL_SQL,
  GET_VERSION_DETAIL_SQL,
  LIST_VERSIONS_SQL,
} from './sqlConstants.js';

type QueryFn = typeof defaultQuery;

type IngredientData = {
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  isOptional: boolean;
  id: string | null;
};

const INGREDIENT_SQL = `insert into ingredients
     (id, recipe_version_id, sort_order, name, quantity, unit, notes, is_optional)
   values (coalesce($8, gen_random_uuid()), $1,$2,$3,$4,$5,$6,$7)`;

const ingredientParams = (
  versionId: string,
  sortOrder: number,
  data: IngredientData,
) => [
  versionId,
  sortOrder,
  data.name,
  data.quantity,
  data.unit,
  data.notes,
  data.isOptional,
  data.id,
];

const toIngredientData = (
  ing: RecipeInput['ingredients'][number],
): IngredientData => ({
  name: ing.name,
  quantity: ing.quantity ?? null,
  unit: ing.unit ?? null,
  notes: ing.notes ?? null,
  isOptional: ing.isOptional,
  id: ing.id ?? null,
});

const insertIngredient = (
  versionId: string,
  sortOrder: number,
  data: IngredientData,
  queryFn: QueryFn,
) => queryFn(INGREDIENT_SQL, ingredientParams(versionId, sortOrder, data));

export const insertIngredients = (
  versionId: string,
  ingredients: RecipeInput['ingredients'],
  queryFn: QueryFn,
) =>
  Promise.all(
    ingredients.map(ing =>
      insertIngredient(
        versionId,
        ing.sortOrder,
        toIngredientData(ing),
        queryFn,
      ),
    ),
  );

type InsertInstructionOptions = {
  versionId: string;
  stepNumber: number;
  body: string;
  ingredientReferences: string[];
  queryFn: QueryFn;
};

const insertInstruction = (opts: InsertInstructionOptions) =>
  opts.queryFn(
    'insert into instructions (recipe_version_id, step_number, body, ingredient_references) values ($1,$2,$3,$4)',
    [
      opts.versionId,
      opts.stepNumber,
      opts.body,
      JSON.stringify(opts.ingredientReferences),
    ],
  );

/**
 * Every referenced ingredient ID must belong to this version (#643):
 * references are host-generated from the version's own ingredient list,
 * so a dangling ID is a contract violation, not user input to sanitize.
 * Callers insert ingredients before instructions in the same
 * transaction, so the version's ingredient IDs are readable here.
 */
const assertReferencesBelongToVersion = async (
  versionId: string,
  instructions: RecipeInput['instructions'],
  queryFn: QueryFn,
) => {
  const referenced = [
    ...new Set(instructions.flatMap(ins => ins.ingredientReferences ?? [])),
  ];
  if (referenced.length === 0) return;
  const result = await queryFn<{id: string}>(
    'select id from ingredients where recipe_version_id = $1 and id = any($2)',
    [versionId, referenced],
  );
  // Normalize the lookup result (#738): some query functions resolve with
  // a pg QueryResult ({rows}), others with a bare rows array. Destructuring
  // {rows} from a bare array left rows undefined and the save died with
  // "rows.map is not a function" — a TypeError masking the real contract.
  // Any other shape yields no rows, so a dangling reference still throws
  // the explicit contract error below, never a TypeError.
  const rawRows = Array.isArray(result) ? result : result.rows;
  const rows: {id: string}[] = Array.isArray(rawRows) ? rawRows : [];
  const found = new Set(rows.map(row => row.id));
  const dangling = referenced.filter(id => !found.has(id));
  if (dangling.length > 0) {
    throw new Error(
      `instruction ingredientReferences must belong to the same recipe version; unknown ingredient ids: ${dangling.join(', ')}`,
    );
  }
};

export const insertInstructions = async (
  versionId: string,
  instructions: RecipeInput['instructions'],
  queryFn: QueryFn,
) => {
  await assertReferencesBelongToVersion(versionId, instructions, queryFn);
  await Promise.all(
    instructions.map(ins =>
      insertInstruction({
        versionId,
        stepNumber: ins.stepNumber,
        body: ins.body,
        ingredientReferences: ins.ingredientReferences ?? [],
        queryFn,
      }),
    ),
  );
};

const linkTag = (versionId: string, tagId: string, queryFn: QueryFn) =>
  queryFn(
    'insert into recipe_tags (recipe_version_id, tag_id) values ($1,$2) on conflict do nothing',
    [versionId, tagId],
  );

export const linkTags = (
  versionId: string,
  tagIds: string[],
  queryFn: QueryFn,
) => Promise.all(tagIds.map(tagId => linkTag(versionId, tagId, queryFn)));

export const deleteIngredientsByVersionId = (
  versionId: string,
  queryFn: QueryFn,
) =>
  queryFn('delete from ingredients where recipe_version_id = $1', [versionId]);

export const deleteInstructionsByVersionId = (
  versionId: string,
  queryFn: QueryFn,
) =>
  queryFn('delete from instructions where recipe_version_id = $1', [versionId]);

export const deleteRecipeTagsByVersionId = (
  versionId: string,
  queryFn: QueryFn,
) =>
  queryFn('delete from recipe_tags where recipe_version_id = $1', [versionId]);

export const deleteRecipeById = (
  recipeId: string,
  userId: string,
  queryFn: QueryFn,
) =>
  queryFn('delete from recipes where id=$1 and user_id=$2', [recipeId, userId]);

export const setVersionImageUrl = (
  versionId: string,
  imageUrl: string,
  queryFn: QueryFn,
) =>
  queryFn(
    'update recipe_versions set image_url = $2 where id = $1 returning id',
    [versionId, imageUrl],
  );

/**
 * Attach an image only while the version still has none (#407): the
 * auto-generation job runs after the save, and a photo the user uploads in the
 * meantime must never be overwritten by the generated one.
 */
export const setVersionImageUrlIfEmpty = (
  versionId: string,
  imageUrl: string,
  queryFn: QueryFn,
) =>
  queryFn(
    'update recipe_versions set image_url = $2 where id = $1 and image_url is null returning id',
    [versionId, imageUrl],
  );
