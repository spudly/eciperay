import type {RecipeImport} from '@eciperay/types';

import {anthropic as defaultAnthropic, SONNET} from './anthropic.js';
import {isAiRefusalText} from './aiRefusal.js';
import {hasRecipeContent} from './recipeContent.js';
import {RecipeImportSchema, parseAiJson} from './schemas.js';

type AnthropicClient = typeof defaultAnthropic;

/**
 * The #831 reword transformation, shared by the admin Data Quality
 * action and import-time rewording (#970): description + instruction
 * prose rewritten in fresh wording, while title, servings, times,
 * ingredients (names, quantities, units, notes) and step
 * order/actions/temperatures/durations are preserved exactly.
 */
const REWORD_SYSTEM = `You are a culinary editor. Rewrite the given recipe's description and instruction text in entirely fresh wording — the goal is that no sentence of the original prose survives — while preserving the dish exactly: same title, servings, times, ingredients (names, quantities, units, notes) and the same cooking steps in the same order with the same actions, temperatures, and durations. Produce a complete recipe as JSON only (no markdown):
{
  "title": string,
  "description": string | null,
  "servings": number,
  "prepTimeMin": number | null,
  "cookTimeMin": number | null,
  "totalTimeMin": number | null,
  "ingredients": [{"sortOrder": number, "name": string, "quantity": number|null, "unit": string|null, "notes": string|null, "isOptional": false}],
  "instructions": [{"stepNumber": number, "body": string}]
}
Number ingredients with sortOrder starting at 0 and steps starting at 1.`;

const REWORD_INSTRUCTION =
  'Reword this recipe\'s description and instructions in your own words to avoid reproducing the source text (copyright avoidance, #831). Keep every ingredient, quantity, and cooking action identical in substance.';

/**
 * Version change summaries recording a recipe's reword state — the
 * same representation the admin reword action uses (a version whose
 * change summary names the reword). The Data Quality queue reads the
 * active version's change summary (via RecipeDetail) to decide
 * whether a recipe still needs a reword (#970).
 */
export const ADMIN_REWORD_CHANGE_SUMMARY =
  'AI reword (admin data quality, #831)';
export const IMPORT_REWORD_CHANGE_SUMMARY = 'AI reword at import (#970)';
export const IMPORT_REWORD_FAILED_CHANGE_SUMMARY =
  'Reword failed at import; manual reword needed (#970)';

type RewordSource = Pick<
  RecipeImport,
  'title' | 'description' | 'servings' | 'prepTimeMin' | 'cookTimeMin' | 'totalTimeMin'
> & {
  ingredients: {
    name: string;
    quantity?: number | null;
    unit?: string | null;
    notes?: string | null;
  }[];
  instructions: {stepNumber: number; body: string}[];
};

/**
 * Run the #831 reword transformation over a recipe's content and
 * return the reworded recipe in import shape. Throws on any provider
 * or parse failure — callers decide the fallback.
 */
export const rewordRecipeContent = async (
  source: RewordSource,
  client: AnthropicClient = defaultAnthropic,
): Promise<RecipeImport> => {
  const response = await client.messages.create({
    model: SONNET,
    max_tokens: 4096,
    system: REWORD_SYSTEM,
    messages: [
      {
        role: 'user',
        content: `Recipe:\n${JSON.stringify({
          title: source.title,
          description: source.description,
          servings: source.servings,
          prepTimeMin: source.prepTimeMin,
          cookTimeMin: source.cookTimeMin,
          ingredients: source.ingredients.map(ingredient => ({
            name: ingredient.name,
            quantity: ingredient.quantity ?? null,
            unit: ingredient.unit ?? null,
            notes: ingredient.notes ?? null,
          })),
          instructions: source.instructions.map(instruction => ({
            stepNumber: instruction.stepNumber,
            body: instruction.body,
          })),
        })}\n\nRequest: ${REWORD_INSTRUCTION}`,
      },
    ],
  });
  const content = response.content[0];
  /* c8 ignore next 3 -- Claude returns non-text blocks only on API errors */
  if (content?.type !== 'text') {
    throw new Error('Unexpected Claude response');
  }
  const parsed = parseAiJson(RecipeImportSchema, content.text);
  return {
    ...parsed,
    totalTimeMin: parsed.totalTimeMin ?? null,
    sourceUrl: parsed.sourceUrl ?? null,
  };
};

/**
 * Import-time reword (#970): reword an imported recipe before it is
 * saved, preserving the import's own source metadata (source URL,
 * source author, source tag names) that the reword schema does not
 * carry. Fail-safe: ANY failure returns the original recipe with
 * `reworded: false` — the caller must then save it PRIVATE and
 * flagged for the Data Quality queue, never public with verbatim
 * source text.
 */
export const tryRewordImportedRecipe = async (
  recipe: RecipeImport,
  client: AnthropicClient = defaultAnthropic,
): Promise<{recipe: RecipeImport; reworded: boolean}> => {
  try {
    const reworded = await rewordRecipeContent(recipe, client);
    // #1058: a reword of a content-less recipe can come back as a
    // refusal ("I cannot rewrite this as it does not contain a recipe
    // description…") dressed up as a title/description, or with all
    // recipe content dropped. Neither is a reword — treat it as a
    // reword failure so the caller falls back to the original recipe
    // (which the import routes then reject when it too is empty)
    // instead of persisting the refusal as recipe prose.
    if (
      !hasRecipeContent(reworded) ||
      isAiRefusalText(reworded.title) ||
      isAiRefusalText(reworded.description)
    ) {
      return {recipe, reworded: false};
    }
    return {
      recipe: {
        ...reworded,
        sourceUrl: recipe.sourceUrl ?? reworded.sourceUrl ?? null,
        sourceAuthor: recipe.sourceAuthor ?? null,
        sourceTagNames: recipe.sourceTagNames,
      },
      reworded: true,
    };
  } catch {
    return {recipe, reworded: false};
  }
};
