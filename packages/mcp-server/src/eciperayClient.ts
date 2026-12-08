/**
 * Thin HTTP client for the Eciperay REST API.
 *
 * Authentication uses the same Supabase bearer token as the web and mobile
 * clients. Configure with ECIPERAY_API_URL (defaults to http://localhost:8080)
 * and ECIPERAY_API_TOKEN.
 */

import {createHash} from 'node:crypto';

import type {
  IngredientInput,
  InstructionInput,
  RecipeUpdatePatch,
} from '@eciperay/types';

export type EciperayClientConfig = {apiUrl: string; apiToken: string};

export const loadConfig = (): EciperayClientConfig => {
  const apiToken = process.env['ECIPERAY_API_TOKEN'];
  if (!apiToken) {
    throw new Error(
      'ECIPERAY_API_TOKEN is required. Provide a Supabase access token for your Eciperay account.',
    );
  }
  const apiUrl = process.env['ECIPERAY_API_URL'] ?? 'http://localhost:8080';
  return {apiUrl: apiUrl.replace(/\/$/, ''), apiToken};
};

export class EciperayApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'EciperayApiError';
    this.status = status;
  }
}

/**
 * Process-wide registry of in-flight read-merge-PUT sequences, keyed by account
 * scope + resource. Shared across every client created in this process so the
 * HTTP transport's per-request clients still serialize against each other.
 */
const sharedResourceLocks = new Map<string, Promise<void>>();

const withSharedResourceLock = async <T>(
  key: string,
  run: () => Promise<T>,
): Promise<T> => {
  const previous = sharedResourceLocks.get(key) ?? Promise.resolve();
  let release: () => void = () => {};
  const current = new Promise<void>(resolve => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  sharedResourceLocks.set(key, chained);
  await previous;
  try {
    return await run();
  } finally {
    release();
    if (sharedResourceLocks.get(key) === chained) {
      sharedResourceLocks.delete(key);
    }
  }
};

/**
 * Ids are UUIDs: PostgreSQL returns them lowercase, but a caller may supply the
 * same id with uppercase hex (z.uuid() accepts both). All id comparisons and
 * lock keys go through this normalization so case never changes meaning.
 */
const normalizeId = (id: string): string => id.toLowerCase();

const sameId = (a: string, b: string): boolean =>
  normalizeId(a) === normalizeId(b);

export const createClient = (config: EciperayClientConfig) => {
  const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
    const headers = new Headers(init?.headers);
    headers.set('content-type', 'application/json');
    headers.set('authorization', `Bearer ${config.apiToken}`);
    const res = await fetch(`${config.apiUrl}/api${path}`, {...init, headers});
    if (!res.ok) {
      const body = await res.text();
      throw new EciperayApiError(
        res.status,
        `Eciperay API ${res.status}: ${body.slice(0, 500)}`,
      );
    }
    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  };

  /**
   * Serialize a read-merge-PUT sequence per resource. The meal and meal-plan
   * endpoints only offer full-replace PUTs, so two mutations of the same record
   * that both read before either writes would silently lose one change — and an
   * MCP caller can trigger exactly that by issuing tool calls in parallel.
   * Chaining each mutation of a resource behind the previous one makes every
   * read observe the previous write. Mutations of different resources still run
   * concurrently.
   *
   * The lock registry is process-wide (see `sharedResourceLocks` above), not
   * per client: the HTTP transport creates a fresh server and client for every
   * POST, so a per-client map would never serialize two remote calls. The lock
   * key is scoped by API URL and a hash of the caller's token, so different
   * accounts never block each other. Serialization across processes (and
   * against other clients such as the web app) still needs API-side conditional
   * writes — tracked in #384.
   */
  const lockScope = `${config.apiUrl}#${createHash('sha256')
    .update(config.apiToken)
    .digest('hex')}`;
  const withResourceLock = async <T>(
    key: string,
    run: () => Promise<T>,
  ): Promise<T> => withSharedResourceLock(`${lockScope}:${key}`, run);
  const withFirstArgLock =
    <A extends unknown[], R>(
      keyPrefix: string,
      fn: (id: string, ...args: A) => Promise<R>,
    ) =>
    (id: string, ...args: A): Promise<R> =>
      withResourceLock(`${keyPrefix}:${normalizeId(id)}`, () =>
        fn(id, ...args),
      );

  const api = {
    listRecipes: (params: {
      search?: string;
      limit?: number;
      offset?: number;
    }) => {
      const qs = new URLSearchParams();
      if (params.search) {
        qs.set('search', params.search);
      }
      if (params.limit !== undefined) {
        qs.set('limit', String(params.limit));
      }
      if (params.offset !== undefined) {
        qs.set('offset', String(params.offset));
      }
      const suffix = qs.size > 0 ? `?${qs.toString()}` : '';
      return request<unknown[]>(`/recipes${suffix}`);
    },
    getRecipe: (id: string) =>
      request<unknown>(`/recipes/${encodeURIComponent(id)}`),
    createRecipe: (input: unknown) =>
      request<unknown>('/recipes', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    /**
     * Partial update. Metadata-only patches take the read-merge-PUT path: the
     * REST API only offers a full-replace PUT for the active version, so read
     * the current recipe, merge the patch over it, and PUT the result. Both
     * endpoints resolve recipes by owner, so a recipe that does not exist or
     * belongs to someone else fails with the API's 404 instead of silently
     * doing nothing.
     *
     * Safeguards on the metadata path:
     *
     * - The recipe is re-read just before the PUT and the merge is built from
     *   that freshest read, so a concurrent edit is not silently overwritten
     *   with stale preserved fields. The comparison covers every preserved
     *   field, not just contentRevision: the API's metadata-save path does not
     *   bump contentRevision, so a revision check alone would miss metadata
     *   edits. If the recipe keeps changing across re-reads, a conflict error
     *   is raised instead.
     * - The result is a fresh GET, so callers receive the same representation as
     *   get_recipe (the PUT response omits the ratings enrichment GET adds).
     *
     * Content patches (ingredients/instructions that differ from the stored
     * lists) take the version path instead (#410): the API locks content on the
     * active version, so the caller must name the version to edit with
     * `versionId` — the server's version-edit endpoint then applies the whole
     * patch (content plus any metadata in the same call) to that version in one
     * transaction: an editable draft is edited in place, while naming the
     * active version branches a new version from it and leaves the named one
     * untouched. The edited version becomes active only when the patch also
     * sets `activate: true` (default false). The result of a version-path
     * update is the edited version's detail, not the recipe detail: with
     * activation off, get_recipe still shows the previously active version.
     * Naming a non-active version routes even a metadata-only patch to that
     * version, so the edit lands on the version the caller named.
     *
     * Recipe-level fields (#609 tranche 3) — `provenance` and `visibility`
     * — are not version fields: they are applied after any edit above,
     * through the provenance endpoint and the sharing endpoint (with its
     * plan and publishing-consent gates) respectively. A patch carrying
     * only those fields skips the read-merge-PUT entirely.
     */
    updateRecipe: async (id: string, patch: RecipeUpdatePatch) => {
      // Recipe-level fields (#609 tranche 3) are not version fields:
      // provenance goes to its own endpoint and visibility to the
      // sharing endpoint, after any version/metadata edit has landed.
      const {provenance, visibility, publishingConsent, ...fields} = patch;
      patch = fields;
      if (
        !hasRecipeUpdateFields(patch) &&
        provenance === undefined &&
        visibility === undefined
      ) {
        throw new Error(
          'update_recipe requires at least one field to update; every field was omitted.',
        );
      }
      const path = `/recipes/${encodeURIComponent(id)}`;
      const applyRecipeLevelFields = async (
        result: unknown,
      ): Promise<unknown> => {
        let current = result;
        if (provenance !== undefined) {
          current = await request<unknown>(`${path}/provenance`, {
            method: 'PATCH',
            body: JSON.stringify({
              source: provenance.source,
              detail: provenance.detail ?? null,
            }),
          });
        }
        if (visibility !== undefined) {
          current = await request<unknown>(`${path}/sharing`, {
            method: 'PATCH',
            body: JSON.stringify({
              visibility,
              ...(publishingConsent !== undefined
                ? {publishingConsent}
                : {}),
            }),
          });
        }
        return current;
      };
      if (!hasRecipeUpdateFields(patch)) {
        // Provenance/visibility-only update: no read-merge-PUT needed.
        return applyRecipeLevelFields(undefined);
      }
      let current = await request<RecipeDetailForUpdate>(path);
      if (
        patch.versionId !== undefined &&
        !sameId(patch.versionId, current.versionId)
      ) {
        const targetPath = `${path}/versions/${encodeURIComponent(patch.versionId)}`;
        const target = await request<VersionDetailForUpdate>(targetPath);
        return applyRecipeLevelFields(
          await request<unknown>(`${targetPath}/edit`, {
            method: 'POST',
            body: JSON.stringify(
              buildVersionEditPayload(target, patch, current.contentRevision),
            ),
          }),
        );
      }
      if (recipeContentChanged(current, patch)) {
        if (patch.versionId === undefined) {
          throw new Error(
            'update_recipe: changing ingredients, instructions, or tips requires versionId (the versionId from get_recipe), so the edit lands on the version you name. The changed content is written atomically to that version — a draft is edited in place; the active version is branched, leaving the original untouched — and becomes active only with activate: true (default false). No changes were written.',
          );
        }
        return applyRecipeLevelFields(
          await request<unknown>(
            `${path}/versions/${encodeURIComponent(patch.versionId)}/edit`,
            {
              method: 'POST',
              body: JSON.stringify({
                ...buildRecipeUpdatePayload(current, patch),
                activate: patch.activate ?? false,
                expectedContentRevision: current.contentRevision,
              }),
            },
          ),
        );
      }
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const fresh = await request<RecipeDetailForUpdate>(path);
        if (
          patch.versionId !== undefined &&
          !sameId(patch.versionId, fresh.versionId)
        ) {
          // The caller named a version: a PUT targets whatever version is
          // active, so an activation landing between the reads would move
          // this edit to a version the caller did not name. Abort instead
          // of re-merging onto the new active version.
          throw new Error(
            'update_recipe aborted: the active version changed while the update was being applied, so no changes were written. Re-read the recipe and retry with its current versionId.',
          );
        }
        if (recipeSnapshot(fresh) === recipeSnapshot(current)) {
          await request<unknown>(path, {
            method: 'PUT',
            body: JSON.stringify(buildRecipeUpdatePayload(fresh, patch)),
          });
          return applyRecipeLevelFields(await request<unknown>(path));
        }
        current = fresh;
        if (recipeContentChanged(current, patch)) {
          throw new Error(
            'update_recipe aborted: the recipe content changed while the update was being applied, so no changes were written. Re-read the recipe and retry with its current versionId.',
          );
        }
      }
      throw new Error(
        'update_recipe aborted: the recipe kept changing while the update was being applied, so no changes were written. Retry the update.',
      );
    },
    listMealPlans: () => request<unknown[]>('/meal-plans'),
    getMealPlan: (id: string) =>
      request<unknown>(`/meal-plans/${encodeURIComponent(id)}`),
    getShoppingList: (mealPlanId: string) =>
      request<unknown[]>(
        `/meal-plans/${encodeURIComponent(mealPlanId)}/shopping-list`,
      ),
    listMeals: () => request<unknown[]>('/meals'),
    getMeal: (id: string) =>
      request<unknown>(`/meals/${encodeURIComponent(id)}`),
    createMeal: (input: MealInput) =>
      request<unknown>('/meals', {method: 'POST', body: JSON.stringify(input)}),
    /**
     * Partial update: the REST API only offers a full-replace PUT for meals, so
     * read the current meal, merge the patch over it, and PUT the result. Both
     * endpoints resolve meals by owner, so a meal that does not exist or
     * belongs to someone else fails with the API's 404.
     */
    updateMeal: async (id: string, patch: MealUpdatePatch) => {
      if (!hasMealUpdateFields(patch)) {
        throw new Error(
          'update_meal requires at least one field to update; every field was omitted.',
        );
      }
      const path = `/meals/${encodeURIComponent(id)}`;
      const current = await request<MealDetailForUpdate>(path);
      return request<unknown>(path, {
        method: 'PUT',
        body: JSON.stringify(buildMealUpdatePayload(current, patch)),
      });
    },
    deleteMeal: async (id: string) => {
      await request<undefined>(`/meals/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return {deleted: true, id};
    },
    /**
     * Add a recipe to a meal, or update its servings when the recipe is already
     * a member. Implemented as read-merge-PUT over the REST API's full-replace
     * meal endpoint; the new member goes last.
     */
    addRecipeToMeal: async (mealId: string, recipe: MealRecipeInput) => {
      const path = `/meals/${encodeURIComponent(mealId)}`;
      const current = await request<MealDetailForUpdate>(path);
      const recipes = mealRecipeInputs(current);
      const existing = recipes.find(member =>
        sameId(member.recipeId, recipe.recipeId),
      );
      if (existing) {
        if (recipe.servingsToCook !== undefined) {
          existing.servingsToCook = recipe.servingsToCook;
        }
        if (recipe.servingsToEat !== undefined) {
          existing.servingsToEat = recipe.servingsToEat;
        }
      } else {
        recipes.push({...recipe});
      }
      return request<unknown>(path, {
        method: 'PUT',
        body: JSON.stringify({
          title: current.title,
          notes: current.notes,
          recipes,
        }),
      });
    },
    removeRecipeFromMeal: async (mealId: string, recipeId: string) => {
      const path = `/meals/${encodeURIComponent(mealId)}`;
      const current = await request<MealDetailForUpdate>(path);
      const recipes = mealRecipeInputs(current);
      if (!recipes.some(member => sameId(member.recipeId, recipeId))) {
        throw new Error(
          `remove_recipe_from_meal: recipe ${recipeId} is not a member of meal ${mealId}; nothing was changed.`,
        );
      }
      if (recipes.length === 1 && (current.ingredients?.length ?? 0) === 0) {
        throw new Error(
          'remove_recipe_from_meal: a meal must keep at least one recipe or direct ingredient; add another member first or delete the meal instead.',
        );
      }
      return request<unknown>(path, {
        method: 'PUT',
        body: JSON.stringify({
          title: current.title,
          notes: current.notes,
          recipes: recipes.filter(member => !sameId(member.recipeId, recipeId)),
        }),
      });
    },
    createMealPlan: (input: MealPlanInput) =>
      request<unknown>('/meal-plans', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    /**
     * Partial update: the REST API only offers a full-replace PUT for meal
     * plans, so read the current plan, merge the patch over it, and PUT the
     * result. A missing or foreign plan fails with the API's 404.
     */
    updateMealPlan: async (id: string, patch: MealPlanUpdatePatch) => {
      if (!hasMealPlanUpdateFields(patch)) {
        throw new Error(
          'update_meal_plan requires at least one field to update; every field was omitted.',
        );
      }
      const path = `/meal-plans/${encodeURIComponent(id)}`;
      const current = await request<MealPlanDetailForUpdate>(path);
      return request<unknown>(path, {
        method: 'PUT',
        body: JSON.stringify(buildMealPlanUpdatePayload(current, patch)),
      });
    },
    deleteMealPlan: async (id: string) => {
      await request<undefined>(`/meal-plans/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return {deleted: true, id};
    },
    /**
     * Add an entry (a meal or a standalone recipe) to a plan, or update its
     * quantity/servings when that meal or recipe is already an entry — the REST
     * API rejects duplicate meals and duplicate recipes in one plan. The new
     * entry goes last; use reorderMealPlanEntries to move it.
     */
    addMealPlanEntry: async (mealPlanId: string, entry: MealPlanEntryInput) => {
      const path = `/meal-plans/${encodeURIComponent(mealPlanId)}`;
      const current = await request<MealPlanDetailForUpdate>(path);
      const entries = mealPlanEntryInputs(current);
      const existing = entries.find(candidate =>
        mealPlanEntriesMatch(candidate, entry),
      );
      if (existing) {
        if (entry.quantity !== undefined) {
          existing.quantity = entry.quantity;
        }
        if (entry.day !== undefined) {
          existing.day = entry.day;
        }
        if ('recipeId' in entry && 'recipeId' in existing) {
          if (entry.servingsToCook !== undefined) {
            existing.servingsToCook = entry.servingsToCook;
          }
          if (entry.servingsToEat !== undefined) {
            existing.servingsToEat = entry.servingsToEat;
          }
        }
      } else {
        entries.push({...entry});
      }
      return request<unknown>(path, {
        method: 'PUT',
        body: JSON.stringify(mealPlanPayload(current, entries)),
      });
    },
    removeMealPlanEntry: async (mealPlanId: string, entryId: string) => {
      const path = `/meal-plans/${encodeURIComponent(mealPlanId)}`;
      const current = await request<MealPlanDetailForUpdate>(path);
      if (!current.entries.some(entry => sameId(entry.id, entryId))) {
        throw new Error(
          `remove_meal_plan_entry: entry ${entryId} is not part of meal plan ${mealPlanId}; nothing was changed.`,
        );
      }
      if (current.entries.length === 1) {
        throw new Error(
          'remove_meal_plan_entry: a meal plan must keep at least one entry; add another entry first or delete the plan instead.',
        );
      }
      const entries = [...current.entries]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .filter(entry => !sameId(entry.id, entryId))
        .map(mealPlanEntryInput);
      return request<unknown>(path, {
        method: 'PUT',
        body: JSON.stringify(mealPlanPayload(current, entries)),
      });
    },
    /**
     * Reorder a plan's entries. `entryIds` must name every current entry
     * exactly once (the ids from get_meal_plan); anything else is an error and
     * nothing is written.
     */
    reorderMealPlanEntries: async (mealPlanId: string, entryIds: string[]) => {
      const path = `/meal-plans/${encodeURIComponent(mealPlanId)}`;
      const current = await request<MealPlanDetailForUpdate>(path);
      const currentIds = current.entries.map(entry => normalizeId(entry.id));
      const requestedIds = entryIds.map(normalizeId);
      const isPermutation =
        requestedIds.length === currentIds.length &&
        new Set(requestedIds).size === requestedIds.length &&
        currentIds.every(id => requestedIds.includes(id));
      if (!isPermutation) {
        throw new Error(
          'reorder_meal_plan_entries: entryIds must list every entry of the plan exactly once (use the entry ids from get_meal_plan); nothing was changed.',
        );
      }
      const byId = new Map(
        current.entries.map(entry => [
          normalizeId(entry.id),
          mealPlanEntryInput(entry),
        ]),
      );
      const entries = requestedIds
        .map(id => byId.get(id))
        .filter(entry => entry !== undefined);
      return request<unknown>(path, {
        method: 'PUT',
        body: JSON.stringify(mealPlanPayload(current, entries)),
      });
    },
  };

  return {
    ...api,
    updateRecipe: withFirstArgLock('recipe', api.updateRecipe),
    updateMeal: withFirstArgLock('meal', api.updateMeal),
    addRecipeToMeal: withFirstArgLock('meal', api.addRecipeToMeal),
    removeRecipeFromMeal: withFirstArgLock('meal', api.removeRecipeFromMeal),
    updateMealPlan: withFirstArgLock('meal-plan', api.updateMealPlan),
    addMealPlanEntry: withFirstArgLock('meal-plan', api.addMealPlanEntry),
    removeMealPlanEntry: withFirstArgLock('meal-plan', api.removeMealPlanEntry),
    reorderMealPlanEntries: withFirstArgLock(
      'meal-plan',
      api.reorderMealPlanEntries,
    ),
  };
};

/**
 * The version-detail shape returned by `GET /recipes/:id/versions/:versionId`,
 * as read here.
 */
type VersionDetailForUpdate = {
  id: string;
  title: string;
  description: string | null;
  servings: number;
  prepTimeMin: number | null;
  cookTimeMin: number | null;
  imageUrl: string | null;
  sourceUrl: string | null;
  /** Version tips (#635); absent on version details from before the field existed. */
  tips?: string[];
  ingredients: (IngredientInput & Record<string, unknown>)[];
  instructions: (InstructionInput & Record<string, unknown>)[];
  tags: {id: string}[];
};

/** Stored or patched ingredients normalized to the REST input shape. */
const ingredientInputs = (
  ingredients: readonly (Partial<IngredientInput> &
    Record<string, unknown>)[],
): IngredientInput[] =>
  ingredients.map((ingredient, index) => ({
    sortOrder: ingredient.sortOrder ?? index,
    // #896: heading rows round-trip through version edits untouched.
    ...(ingredient.kind !== undefined ? {kind: ingredient.kind} : {}),
    name: ingredient.name as string,
    quantity: ingredient.quantity ?? null,
    unit: ingredient.unit ?? null,
    notes: ingredient.notes ?? null,
    isOptional: ingredient.isOptional ?? false,
  }));

/** Stored or patched instructions normalized to the REST input shape. */
const instructionInputs = (
  instructions: readonly (Partial<InstructionInput> &
    Record<string, unknown>)[],
): InstructionInput[] =>
  instructions.map((instruction, index) => ({
    stepNumber: instruction.stepNumber ?? index + 1,
    // #896: heading rows and step names round-trip through version edits.
    ...(instruction.kind !== undefined ? {kind: instruction.kind} : {}),
    ...(instruction.title !== undefined ? {title: instruction.title} : {}),
    body: instruction.body as string,
  }));

/**
 * Merge a partial update over a stored version detail, producing the payload
 * the REST version-edit endpoint expects (#410). Fields the patch does not
 * provide are carried over from the named version (not the active one), so the
 * edit lands entirely on the version the caller specified.
 */
export const buildVersionEditPayload = (
  current: VersionDetailForUpdate,
  patch: RecipeUpdatePatch,
  expectedContentRevision?: number,
): Record<string, unknown> => {
  if (!hasRecipeUpdateFields(patch)) {
    throw new Error(
      'update_recipe requires at least one field to update; every field was omitted.',
    );
  }
  return {
    title: patch.title ?? current.title,
    description:
      patch.description !== undefined ? patch.description : current.description,
    servings: patch.servings ?? current.servings,
    prepTimeMin:
      patch.prepTimeMin !== undefined ? patch.prepTimeMin : current.prepTimeMin,
    cookTimeMin:
      patch.cookTimeMin !== undefined ? patch.cookTimeMin : current.cookTimeMin,
    imageUrl: current.imageUrl,
    sourceUrl:
      patch.sourceUrl !== undefined ? patch.sourceUrl : current.sourceUrl,
    tips: patch.tips ?? current.tips ?? [],
    ingredients: ingredientInputs(patch.ingredients ?? current.ingredients),
    instructions: instructionInputs(patch.instructions ?? current.instructions),
    tagIds: patch.tagIds ?? current.tags.map(tag => tag.id),
    activate: patch.activate ?? false,
    // The recipe revision the merged payload was built from: the server
    // bumps it only if it still matches, so a payload built from a stale
    // snapshot aborts with a conflict instead of overwriting a newer edit.
    ...(expectedContentRevision !== undefined ? {expectedContentRevision} : {}),
  };
};

/** The recipe-detail shape returned by `GET /recipes/:id`, as read here. */
type RecipeDetailForUpdate = {
  contentRevision: number;
  versionId: string;
  title: string;
  description: string | null;
  servings: number;
  prepTimeMin: number | null;
  cookTimeMin: number | null;
  imageUrl: string | null;
  sourceUrl: string | null;
  ingredients: (IngredientInput & Record<string, unknown>)[];
  instructions: (InstructionInput & Record<string, unknown>)[];
  tags: {id: string}[];
};

const PATCH_FIELDS: (keyof RecipeUpdatePatch)[] = [
  'title',
  'description',
  'servings',
  'prepTimeMin',
  'cookTimeMin',
  'sourceUrl',
  'tips',
  'ingredients',
  'instructions',
  'tagIds',
];

const serializeIngredients = (
  ingredients: readonly (Partial<IngredientInput> &
    Record<string, unknown>)[],
): string =>
  [...ingredients]
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map(ingredient =>
      [
        ingredient.name,
        ingredient.quantity ?? null,
        ingredient.unit ?? null,
        ingredient.notes ?? null,
        ingredient.isOptional ?? false,
      ].join('|'),
    )
    .join(';');

const serializeInstructions = (
  instructions: readonly (Partial<InstructionInput> &
    Record<string, unknown>)[],
): string =>
  [...instructions]
    .sort((a, b) => (a.stepNumber ?? 0) - (b.stepNumber ?? 0))
    .map(instruction => `${instruction.stepNumber}:${instruction.body}`)
    .join(';');

/** The content lists of a stored recipe or version detail, as read here. */
type ContentLists = {
  ingredients: (IngredientInput & Record<string, unknown>)[];
  instructions: (InstructionInput & Record<string, unknown>)[];
  /** Version tips (#635); recipe details do not carry them, so a provided tips list always reads as a change there. */
  tips?: readonly string[];
};

/**
 * True when the patch's ingredients, instructions, or tips differ from the
 * stored lists. Lists identical to the stored ones are not a content change:
 * they keep the update on its metadata-only path. Mirrors the comparison in
 * the server's recipeContentEquals.
 */
const recipeContentChanged = (
  current: ContentLists,
  patch: RecipeUpdatePatch,
): boolean =>
  (patch.ingredients !== undefined &&
    serializeIngredients(patch.ingredients) !==
      serializeIngredients(current.ingredients)) ||
  (patch.instructions !== undefined &&
    serializeInstructions(patch.instructions) !==
      serializeInstructions(current.instructions)) ||
  (patch.tips !== undefined &&
    JSON.stringify(patch.tips) !== JSON.stringify(current.tips ?? null));

/**
 * The fields a merged PUT would carry over from a stored recipe, serialized for
 * change detection between two reads. Includes contentRevision and versionId,
 * but does not rely on them alone: the API's metadata-save path
 * (saveRecipeMetadata) never bumps contentRevision.
 */
const recipeSnapshot = (recipe: RecipeDetailForUpdate): string =>
  JSON.stringify({
    contentRevision: recipe.contentRevision,
    versionId: recipe.versionId,
    title: recipe.title,
    description: recipe.description,
    servings: recipe.servings,
    prepTimeMin: recipe.prepTimeMin,
    cookTimeMin: recipe.cookTimeMin,
    imageUrl: recipe.imageUrl,
    sourceUrl: recipe.sourceUrl,
    ingredients: serializeIngredients(recipe.ingredients),
    instructions: serializeInstructions(recipe.instructions),
    tagIds: recipe.tags.map(tag => tag.id),
  });

/** True when the patch provides at least one field to change. */
const hasRecipeUpdateFields = (patch: RecipeUpdatePatch): boolean =>
  PATCH_FIELDS.some(field => patch[field] !== undefined);

/**
 * Merge a partial update over the stored recipe detail, producing the full
 * payload the REST `PUT /recipes/:id` endpoint expects. Fields the patch does
 * not provide are carried over from the stored recipe (including imageUrl,
 * which `update_recipe` cannot change), so a partial
 * update never clears data it did not mention.
 */
export const buildRecipeUpdatePayload = (
  current: RecipeDetailForUpdate,
  patch: RecipeUpdatePatch,
): Record<string, unknown> => {
  if (!hasRecipeUpdateFields(patch)) {
    throw new Error(
      'update_recipe requires at least one field to update; every field was omitted.',
    );
  }
  return {
    title: patch.title ?? current.title,
    description:
      patch.description !== undefined ? patch.description : current.description,
    servings: patch.servings ?? current.servings,
    prepTimeMin:
      patch.prepTimeMin !== undefined ? patch.prepTimeMin : current.prepTimeMin,
    cookTimeMin:
      patch.cookTimeMin !== undefined ? patch.cookTimeMin : current.cookTimeMin,
    imageUrl: current.imageUrl,
    sourceUrl:
      patch.sourceUrl !== undefined ? patch.sourceUrl : current.sourceUrl,
    // Tips are sent only when the patch provides them (#635): this payload
    // also feeds the version-edit endpoint, where an omitted list preserves
    // the named version's stored tips.
    ...(patch.tips !== undefined ? {tips: patch.tips} : {}),
    ingredients: ingredientInputs(patch.ingredients ?? current.ingredients),
    instructions: instructionInputs(patch.instructions ?? current.instructions),
    tagIds: patch.tagIds ?? current.tags.map(tag => tag.id),
  };
};

/** Recipe membership shapes accepted by the REST meal endpoints. */
export type MealRecipeInput = {
  recipeId: string;
  servingsToCook?: number;
  servingsToEat?: number;
};

/** Direct-ingredient shapes accepted by the REST meal endpoints (#362). */
type MealIngredientInput = {
  name: string;
  quantity?: number | null;
  unit?: string | null;
  servingsToCook?: number;
  servingsToEat?: number;
};

export type MealInput = {
  title: string;
  notes?: string | null;
  recipes: MealRecipeInput[];
  ingredients?: MealIngredientInput[];
};

/**
 * The subset of meal fields `update_meal` may change. A field left `undefined`
 * is preserved from the stored meal; `notes` set to `null` clears it. Providing
 * `recipes` replaces the whole member list; providing `ingredients` replaces
 * the whole direct-ingredient list (and re-estimates its nutrition).
 */
export type MealUpdatePatch = {
  title?: string;
  notes?: string | null;
  recipes?: MealRecipeInput[];
  ingredients?: MealIngredientInput[];
};

/** Entry shapes accepted by the REST meal-plan endpoints. */
export type MealPlanEntryInput =
  | {mealId: string; quantity?: number; day?: string | null}
  | {
      recipeId: string;
      servingsToCook?: number;
      servingsToEat?: number;
      quantity?: number;
      day?: string | null;
    };

export type MealPlanInput = {
  title: string;
  notes?: string | null;
  startsOn?: string | null;
  endsOn?: string | null;
  entries: MealPlanEntryInput[];
};

/**
 * The subset of meal-plan fields `update_meal_plan` may change. A field left
 * `undefined` is preserved from the stored plan; `notes`, `startsOn`, and
 * `endsOn` set to `null` clear them. Providing `entries` replaces the whole
 * entry list (in the given order).
 */
export type MealPlanUpdatePatch = {
  title?: string;
  notes?: string | null;
  startsOn?: string | null;
  endsOn?: string | null;
  entries?: MealPlanEntryInput[];
};

/** The meal-detail shape returned by `GET /meals/:id`, as read here. */
type MealDetailForUpdate = {
  title: string;
  notes: string | null;
  members: {
    recipeId: string;
    sortOrder: number;
    servingsToCook: number;
    servingsToEat: number;
  }[];
  // Direct ingredients (#362); absent on detail responses from before
  // the field existed. Read here so update payloads can judge the
  // at-least-one-member rule against the stored rows; the rows
  // themselves are re-sent only when a patch explicitly provides
  // `ingredients` — an omitted field preserves them server-side
  // instead of re-estimating them (#432).
  ingredients?: {
    name: string;
    quantity: number | null;
    unit: string | null;
    sortOrder: number;
    servingsToCook: number;
    servingsToEat: number;
  }[];
};

/** The meal-plan entry shape returned by `GET /meal-plans/:id`. */
type MealPlanEntryForUpdate =
  | {
      type: 'meal';
      id: string;
      mealId: string;
      sortOrder: number;
      quantity: number;
      // Optional day (#539); absent on detail responses from before
      // the field existed.
      day?: string | null;
    }
  | {
      type: 'recipe';
      id: string;
      recipeId: string;
      sortOrder: number;
      quantity: number;
      servingsToCook: number;
      servingsToEat: number;
      day?: string | null;
    };

/** The meal-plan-detail shape returned by `GET /meal-plans/:id`. */
type MealPlanDetailForUpdate = {
  title: string;
  notes: string | null;
  startsOn: string | null;
  endsOn: string | null;
  entries: MealPlanEntryForUpdate[];
};

const MEAL_PATCH_FIELDS: (keyof MealUpdatePatch)[] = [
  'title',
  'notes',
  'recipes',
  'ingredients',
];

const MEAL_PLAN_PATCH_FIELDS: (keyof MealPlanUpdatePatch)[] = [
  'title',
  'notes',
  'startsOn',
  'endsOn',
  'entries',
];

/** True when the patch provides at least one field to change. */
const hasMealUpdateFields = (patch: MealUpdatePatch): boolean =>
  MEAL_PATCH_FIELDS.some(field => patch[field] !== undefined);

/** True when the patch provides at least one field to change. */
const hasMealPlanUpdateFields = (patch: MealPlanUpdatePatch): boolean =>
  MEAL_PLAN_PATCH_FIELDS.some(field => patch[field] !== undefined);

/** A stored meal's members as full-replace PUT inputs, in stored order. */
const mealRecipeInputs = (meal: MealDetailForUpdate): MealRecipeInput[] =>
  [...meal.members]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(member => ({
      recipeId: member.recipeId,
      servingsToCook: member.servingsToCook,
      servingsToEat: member.servingsToEat,
    }));

/**
 * Merge a partial meal update over the stored meal detail, producing the full
 * payload the REST `PUT /meals/:id` endpoint expects.
 */
export const buildMealUpdatePayload = (
  current: MealDetailForUpdate,
  patch: MealUpdatePatch,
): MealInput => {
  if (!hasMealUpdateFields(patch)) {
    throw new Error(
      'update_meal requires at least one field to update; every field was omitted.',
    );
  }
  const recipes = patch.recipes ?? mealRecipeInputs(current);
  const ingredientCount =
    patch.ingredients !== undefined
      ? patch.ingredients.length
      : (current.ingredients?.length ?? 0);
  if (recipes.length + ingredientCount < 1) {
    throw new Error(
      'update_meal would leave the meal with no recipes and no direct ingredients; a meal must keep at least one of either. Nothing was changed.',
    );
  }
  return {
    title: patch.title ?? current.title,
    notes: patch.notes !== undefined ? patch.notes : current.notes,
    recipes,
    // `ingredients` is sent only when the patch provides it (#432): the
    // server preserves the stored direct-ingredient rows when the field
    // is omitted, while a sent list is full-replaced — re-estimating
    // (and possibly nulling) nutrition for every entry in it. That cost
    // is correct only for an update that actually edits the ingredients.
    ...(patch.ingredients !== undefined
      ? {ingredients: patch.ingredients}
      : {}),
  };
};

/** One stored plan entry as a full-replace PUT input. */
const mealPlanEntryInput = (
  entry: MealPlanEntryForUpdate,
): MealPlanEntryInput =>
  entry.type === 'meal'
    ? {mealId: entry.mealId, quantity: entry.quantity, day: entry.day ?? null}
    : {
        recipeId: entry.recipeId,
        servingsToCook: entry.servingsToCook,
        servingsToEat: entry.servingsToEat,
        quantity: entry.quantity,
        day: entry.day ?? null,
      };

/** A stored plan's entries as full-replace PUT inputs, in stored order. */
export const mealPlanEntryInputs = (
  plan: MealPlanDetailForUpdate,
): MealPlanEntryInput[] =>
  [...plan.entries]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(mealPlanEntryInput);

/**
 * Merge a partial meal-plan update over the stored plan detail, producing the
 * full payload the REST `PUT /meal-plans/:id` endpoint expects.
 */
export const buildMealPlanUpdatePayload = (
  current: MealPlanDetailForUpdate,
  patch: MealPlanUpdatePatch,
): MealPlanInput => {
  if (!hasMealPlanUpdateFields(patch)) {
    throw new Error(
      'update_meal_plan requires at least one field to update; every field was omitted.',
    );
  }
  return {
    title: patch.title ?? current.title,
    notes: patch.notes !== undefined ? patch.notes : current.notes,
    startsOn: patch.startsOn !== undefined ? patch.startsOn : current.startsOn,
    endsOn: patch.endsOn !== undefined ? patch.endsOn : current.endsOn,
    entries: patch.entries ?? mealPlanEntryInputs(current),
  };
};

/** Full-replace plan payload carrying the stored fields plus new entries. */
const mealPlanPayload = (
  current: MealPlanDetailForUpdate,
  entries: MealPlanEntryInput[],
): MealPlanInput => ({
  title: current.title,
  notes: current.notes,
  startsOn: current.startsOn,
  endsOn: current.endsOn,
  entries,
});

/** True when two entry inputs name the same meal or the same recipe. */
const mealPlanEntriesMatch = (
  a: MealPlanEntryInput,
  b: MealPlanEntryInput,
): boolean =>
  ('mealId' in a && 'mealId' in b && sameId(a.mealId, b.mealId)) ||
  ('recipeId' in a && 'recipeId' in b && sameId(a.recipeId, b.recipeId));

export type EciperayClient = ReturnType<typeof createClient>;
