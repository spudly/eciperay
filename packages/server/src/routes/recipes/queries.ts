import {randomUUID} from 'node:crypto';

import type {RecipeInput} from '@eciperay/types';

import {query as defaultQuery} from '../../db/query.js';

export {
  GET_RECIPE_DETAIL_SQL,
  GET_RECIPE_DETAILS_BATCH_SQL,
  GET_VERSION_DETAIL_SQL,
  LIST_VERSIONS_SQL,
} from './sqlConstants.js';

type QueryFn = typeof defaultQuery;

type IngredientData = {
  kind: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  isOptional: boolean;
  id: string | null;
  componentRecipeId: string | null;
};

const INGREDIENT_SQL = `insert into ingredients
     (id, recipe_version_id, sort_order, kind, name, quantity, unit, notes, is_optional, component_recipe_id)
   values (coalesce($8, gen_random_uuid()), $1,$2,$9,$3,$4,$5,$6,$7,$10)`;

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
  data.kind,
  data.componentRecipeId,
];

const toIngredientData = (
  ing: RecipeInput['ingredients'][number],
): IngredientData => ({
  kind: ing.kind ?? 'ingredient',
  name: ing.name,
  quantity: ing.quantity ?? null,
  unit: ing.unit ?? null,
  notes: ing.notes ?? null,
  isOptional: ing.isOptional,
  id: ing.id ?? null,
  // #1063: only 'recipe' rows carry a component reference; a stray
  // reference on a plain/heading row is dropped rather than stored.
  // insertIngredients, the only path to toIngredientData, asserts
  // recipe rows name a component recipe before this runs, so a
  // 'recipe' row's componentRecipeId is always present here.
  componentRecipeId:
    (ing.kind ?? 'ingredient') === 'recipe' ? ing.componentRecipeId! : null,
});

const insertIngredient = (
  versionId: string,
  sortOrder: number,
  data: IngredientData,
  queryFn: QueryFn,
) => queryFn(INGREDIENT_SQL, ingredientParams(versionId, sortOrder, data));

/**
 * Ingredients for a NEW version must carry fresh IDs (#1274):
 * `ingredients.id` is the table's sole primary key, so re-inserting
 * the source version's ingredient IDs into a new version collides
 * with the source rows still in the table (`ingredients_pkey`) —
 * the same defect #737 fixed for `cloneVersionChildren`. Every
 * ingredient that arrives with an ID gets a fresh one, and each
 * instruction's `ingredientReferences` are rewritten through the
 * old -> new mapping (#643) so references point at the new version's
 * own ingredients. References to IDs outside the input are left
 * untouched, so the dangling-reference check in insertInstructions
 * still rejects them. Ingredients without an ID stay ID-less (the
 * database generates one, as before).
 */
export const remapIngredientIdsForNewVersion = (
  ingredients: RecipeInput['ingredients'],
  instructions: RecipeInput['instructions'],
): {
  ingredients: RecipeInput['ingredients'];
  instructions: RecipeInput['instructions'];
} => {
  const idMap = new Map<string, string>();
  const remappedIngredients = ingredients.map(ingredient => {
    if (!ingredient.id) return ingredient;
    const newId = randomUUID();
    idMap.set(ingredient.id, newId);
    return {...ingredient, id: newId};
  });
  if (idMap.size === 0) {
    return {ingredients: remappedIngredients, instructions};
  }
  const remappedInstructions = instructions.map(instruction => {
    if (!instruction.ingredientReferences?.length) return instruction;
    return {
      ...instruction,
      ingredientReferences: instruction.ingredientReferences.map(
        id => idMap.get(id) ?? id,
      ),
    };
  });
  return {ingredients: remappedIngredients, instructions: remappedInstructions};
};

/**
 * In-place variant of the #1274 remap, for replace-in-place saves
 * (replaceVersionChildren): the delete that precedes the insert only
 * clears THIS version's rows, so an incoming ingredient ID owned by a
 * DIFFERENT version still collides on `ingredients_pkey` — as does an
 * ID duplicated within the payload itself. IDs that belong to this
 * version (or to no row) are preserved verbatim, keeping the #643
 * behavior for the normal case; foreign and duplicate IDs get fresh
 * ones. Instruction references are rewritten to the first occurrence's
 * final ID, so they still resolve to this version's own ingredients.
 */
export const remapIngredientIdsForReplace = (
  ingredients: RecipeInput['ingredients'],
  instructions: RecipeInput['instructions'],
  foreignIds: ReadonlySet<string>,
): {
  ingredients: RecipeInput['ingredients'];
  instructions: RecipeInput['instructions'];
} => {
  const idMap = new Map<string, string>();
  const seen = new Set<string>();
  const remappedIngredients = ingredients.map(ingredient => {
    if (!ingredient.id) return ingredient;
    const isDuplicate = seen.has(ingredient.id);
    seen.add(ingredient.id);
    const isForeign = foreignIds.has(ingredient.id);
    if (!isForeign && !isDuplicate) return ingredient;
    const newId = randomUUID();
    if (isForeign && !idMap.has(ingredient.id)) {
      idMap.set(ingredient.id, newId);
    }
    return {...ingredient, id: newId};
  });
  if (idMap.size === 0) {
    return {ingredients: remappedIngredients, instructions};
  }
  const remappedInstructions = instructions.map(instruction => {
    if (!instruction.ingredientReferences?.length) return instruction;
    return {
      ...instruction,
      ingredientReferences: instruction.ingredientReferences.map(
        id => idMap.get(id) ?? id,
      ),
    };
  });
  return {ingredients: remappedIngredients, instructions: remappedInstructions};
};

export const insertIngredients = (
  versionId: string,
  ingredients: RecipeInput['ingredients'],
  queryFn: QueryFn,
) => {
  assertHeadingRowsHaveText([], ingredients);
  assertRecipeRowsHaveComponent(ingredients);
  return Promise.all(
    ingredients.map(ing =>
      insertIngredient(
        versionId,
        ing.sortOrder,
        toIngredientData(ing),
        queryFn,
      ),
    ),
  );
};

type InsertInstructionOptions = {
  versionId: string;
  stepNumber: number;
  kind: string;
  title: string | null;
  body: string;
  ingredientReferences: string[];
  queryFn: QueryFn;
};

const insertInstruction = (opts: InsertInstructionOptions) =>
  opts.queryFn(
    'insert into instructions (recipe_version_id, step_number, kind, title, body, ingredient_references) values ($1,$2,$3,$4,$5,$6)',
    [
      opts.versionId,
      opts.stepNumber,
      opts.kind,
      opts.title,
      opts.body,
      JSON.stringify(opts.ingredientReferences),
    ],
  );

/**
 * Write-path normalization for the #896 heading-row model: a step's
 * title is trimmed and an empty title reads as null; heading rows
 * (instructions and ingredients alike) must carry non-empty text —
 * a heading with no text is a contract violation, not user input to
 * sanitize, exactly like a dangling ingredient reference (#643).
 */
const normalizeInstructionTitle = (
  title: string | null | undefined,
): string | null => {
  const trimmed = title?.trim();
  return trimmed ? trimmed : null;
};

const assertHeadingRowsHaveText = (
  instructions: RecipeInput['instructions'],
  ingredients: RecipeInput['ingredients'],
) => {
  for (const ins of instructions) {
    if ((ins.kind ?? 'step') === 'heading' && ins.body.trim().length === 0) {
      throw new Error(
        'instruction heading rows must have non-empty body text',
      );
    }
  }
  for (const ing of ingredients) {
    if (
      (ing.kind ?? 'ingredient') === 'heading' &&
      ing.name.trim().length === 0
    ) {
      throw new Error('ingredient heading rows must have non-empty name text');
    }
  }
};

/**
 * #1063 tranche 1: a 'recipe' row must name its component at save time.
 * A null component_recipe_id is meaningful only as a stored state (the
 * component was deleted after the row was written — the FK sets it
 * null and readers render a placeholder); it is never valid input.
 * Cycle rejection needs the parent recipe id and lives in the save
 * paths (lib/expandComponentIngredients.prepareComponentReferenceRows).
 */
const assertRecipeRowsHaveComponent = (
  ingredients: RecipeInput['ingredients'],
) => {
  for (const ing of ingredients) {
    if ((ing.kind ?? 'ingredient') === 'recipe' && !ing.componentRecipeId) {
      throw new Error('recipe ingredient rows must name a component recipe');
    }
  }
};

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
  assertHeadingRowsHaveText(instructions, []);
  await assertReferencesBelongToVersion(versionId, instructions, queryFn);
  await Promise.all(
    instructions.map(ins =>
      insertInstruction({
        versionId,
        stepNumber: ins.stepNumber,
        kind: ins.kind ?? 'step',
        title:
          (ins.kind ?? 'step') === 'heading'
            ? null
            : normalizeInstructionTitle(ins.title),
        body: ins.body,
        ingredientReferences:
          (ins.kind ?? 'step') === 'heading'
            ? []
            : (ins.ingredientReferences ?? []),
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
