import type {RecipeImport} from '@eciperay/types';

import {anthropic as defaultAnthropic, HAIKU, SONNET} from './anthropic.js';
import {isAiRefusalText} from './aiRefusal.js';
import {splitPreparationQualifier} from './parseIngredientText.js';
import {RecipeImportSchema} from './schemas.js';
import {parseAiJson} from './validate.js';

type AnthropicClient = typeof defaultAnthropic;

const SYSTEM_PROMPT = `You are a recipe parser. Given raw webpage text, extract the recipe
and return ONLY valid JSON matching this exact shape (no markdown, no explanation):
{
  "title": string,
  "description": string | null,
  "servings": number,
  "prepTimeMin": number | null,
  "cookTimeMin": number | null,
  "totalTimeMin": number | null,
  "ingredients": [{"sortOrder": number, "name": string, "quantity": number|null, "unit": string|null, "notes": string|null, "isOptional": false}],
  "instructions": [{"stepNumber": number, "body": string}],
  "sourceTagNames": string[]
}
For "sourceTagNames", list the classification the page itself declares for the recipe: its category (e.g. "Dinner", "Dessert"), its cuisine (e.g. "Italian"), and any keywords it states, in that order, at most 10 values. Use only values the page states — do not invent classifications — and return an empty array when the page declares none.
Extract structured recipe fields only: do not reproduce the page's intro, headnote, or blog narrative anywhere in the output. For "description", describe the dish itself in your own words (its key ingredients, flavors, and how it is served) — never copy the source's wording, stories, personal references, or mentions of the author or site.
Preserve the original ingredient and instruction order from the source text. Number ingredients with sortOrder starting at 0 and steps starting at 1 in sequence.
Put each ingredient's preparation qualifier (words like chopped, diced, minced, divided, or "to taste" that follow the ingredient name after a comma) in that ingredient's "notes" field, never appended to its "name": for example, "3 carrots, chopped" becomes {"name": "carrots", "quantity": 3, "unit": null, "notes": "chopped"}.
If the source text does not include a description, write a brief appetizing 1-2 sentence summary based on the recipe contents.`;

const callClaude = (
  text: string,
  client: AnthropicClient,
  signal?: AbortSignal,
) =>
  client.messages.create(
    {
      model: SONNET,
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [{role: 'user', content: text.slice(0, 12_000)}],
    },
    {signal},
  );

const generateDescription = async (
  pageText: string,
  title: string,
  client: AnthropicClient,
  signal?: AbortSignal,
) => {
  // A parse that only finishes after its stage deadline must not start
  // this second request: the caller has already abandoned the result.
  signal?.throwIfAborted();
  const message = await client.messages.create(
    {
      model: HAIKU,
      max_tokens: 150,
      system:
        'Write one appetizing sentence describing the recipe. Return only the description text.',
      messages: [
        {
          role: 'user',
          content: `Recipe title: ${title}\n\nRecipe text:\n${pageText.slice(0, 3000)}`,
        },
      ],
    },
    {signal},
  );
  const first = message.content[0];
  if (first?.type !== 'text') {
    return null;
  }
  const description = first.text.trim();
  // #1058: a refusal ("I cannot…") is not a description of the dish.
  if (!description || isAiRefusalText(description)) {
    return null;
  }
  return description;
};

const extractText = (
  content: Awaited<ReturnType<typeof callClaude>>['content'][number],
): string => {
  /* c8 ignore next 3 -- Claude returns non-text blocks only on API errors */
  if (content.type !== 'text') {
    throw new Error('Unexpected Claude response type');
  }
  return content.text;
};

export const parseWithClaude = async (
  pageText: string,
  sourceUrl: string | null,
  client: AnthropicClient = defaultAnthropic,
  signal?: AbortSignal,
): Promise<RecipeImport> => {
  const message = await callClaude(pageText, client, signal);
  const first = message.content[0];
  /* c8 ignore next 3 -- Claude returns empty content only on API errors */
  if (!first) {
    throw new Error('Empty Claude response');
  }
  const text = extractText(first);
  const parsed = parseAiJson(RecipeImportSchema, text);
  // Deterministic backstop for the prompt rule above (#498): when the
  // model still returns a preparation qualifier glued to an
  // ingredient's name with empty notes, split it into notes — the same
  // post-parse step the schema.org parser applies.
  const ingredients = parsed.ingredients.map(ingredient => {
    const split = splitPreparationQualifier(ingredient.name, ingredient.notes);
    return {...ingredient, name: split.name, notes: split.notes};
  });
  const trimmedDescription = parsed.description?.trim();
  const description =
    trimmedDescription &&
    trimmedDescription.length > 0 &&
    !isAiRefusalText(trimmedDescription)
      ? trimmedDescription
      : await generateDescription(pageText, parsed.title, client, signal);
  // The model is asked for at most 10 declared values, but its output is
  // untrusted: apply the same trim / dedupe / cap the schema.org parser
  // guarantees so downstream resolution sees one normalized shape.
  const seenSourceTags = new Set<string>();
  const sourceTagNames: string[] = [];
  for (const entry of parsed.sourceTagNames ?? []) {
    const name = entry.trim();
    const key = name.toLowerCase();
    if (name && !seenSourceTags.has(key)) {
      seenSourceTags.add(key);
      sourceTagNames.push(name);
    }
  }
  return {
    ...parsed,
    ingredients,
    description,
    totalTimeMin: parsed.totalTimeMin ?? null,
    sourceUrl,
    sourceTagNames: sourceTagNames.slice(0, 10),
  };
};
