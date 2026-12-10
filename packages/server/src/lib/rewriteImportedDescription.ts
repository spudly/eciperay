import type {RecipeImport} from '@eciperay/types';

import {anthropic as defaultAnthropic, HAIKU} from './anthropic.js';
import {isAiRefusalText} from './aiRefusal.js';

type AnthropicClient = typeof defaultAnthropic;

// Import prose cleanup (#609 tranche 2, Stephen's 2026-11-19
// amendment): narrative prose that survives an import — above all the
// description — is the source author's expression, not a structured
// recipe fact, so it is never saved verbatim. This pass rewrites it in
// different words, describing the dish itself only: stories, personal
// references, and source-author narrative are stripped out. Structured
// fields (ingredients, functional instruction steps) are facts and are
// NOT rewritten — this pass touches the description only.
const SYSTEM_PROMPT = `You rewrite recipe descriptions for a recipe library. Rewrite the given description in your own words as 1-2 sentences describing the dish itself only: its key ingredients, flavors, texture, and how it is served. Remove any story, memory, personal reference, first-person narration, and anything about the author or the website it came from. Do not copy phrases from the original. Return ONLY the rewritten description text. If the original contains nothing that describes the dish itself, return an empty response.`;

/**
 * Rewrite an imported recipe's description, or return null when there
 * is nothing to save: no description to rewrite, the rewrite came back
 * empty or as a verbatim copy of the source prose, or the rewrite pass
 * failed / is unavailable. The failure fallback is deliberate (#609):
 * drop the narrative description rather than saving verbatim source
 * prose.
 */
export const rewriteImportedDescription = async (
  recipe: RecipeImport,
  client: AnthropicClient = defaultAnthropic,
  signal?: AbortSignal,
): Promise<string | null> => {
  const original = recipe.description?.trim();
  if (!original) {
    return null;
  }
  // Do not start a provider request after the caller's stage deadline
  // (same guard as selectTagIdsForRecipe).
  signal?.throwIfAborted();
  try {
    const message = await client.messages.create(
      {
        model: HAIKU,
        max_tokens: 200,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: `Recipe title: ${recipe.title}\n\nOriginal description:\n${original}`,
          },
        ],
      },
      {signal},
    );
    const first = message.content[0];
    if (first?.type !== 'text') {
      return null;
    }
    const rewritten = first.text.trim();
    if (!rewritten || rewritten === original) {
      return null;
    }
    // #1058: when the source describes no dish, the model can answer
    // with a refusal sentence instead of the empty response the prompt
    // asks for. A refusal is not a dish description — drop it like any
    // other unusable rewrite rather than saving it as the description.
    if (isAiRefusalText(rewritten)) {
      return null;
    }
    return rewritten;
  } catch (error) {
    // An abort is the caller's deadline speaking, not a rewrite
    // failure: propagate it so stage-timeout handling still applies.
    if (signal?.aborted) {
      throw error;
    }
    return null;
  }
};

/**
 * Return the imported recipe with its description cleaned by
 * {@link rewriteImportedDescription} (rewritten, or null when the
 * rewrite cannot produce a clean description). A recipe with no
 * description passes through untouched and costs no provider call.
 */
export const cleanImportedRecipeDescription = async (
  recipe: RecipeImport,
  client: AnthropicClient = defaultAnthropic,
  signal?: AbortSignal,
): Promise<RecipeImport> => {
  if (!recipe.description?.trim()) {
    return recipe;
  }
  const description = await rewriteImportedDescription(recipe, client, signal);
  return {...recipe, description};
};
