import {serverLog} from './posthogLogs.js';
import type {TagOption} from './tagQueries.js';

const normalizeTagName = (name: string): string => name.trim().toLowerCase();

/**
 * Declared source metadata attaches deterministically: a source value
 * either names one of the user's existing tags exactly (after trim and
 * case folding) or it does not attach at all. Fuzzy matching would let
 * untrusted third-party text silently merge distinct tags ("Dinners"
 * is not "Dinner").
 */
export const resolveSourceTagIds = (
  sourceTagNames: string[] | undefined,
  availableTags: TagOption[],
): string[] => {
  const nameToId = new Map(
    availableTags.map(tag => [normalizeTagName(tag.name), tag.id]),
  );
  const seen = new Set<string>();
  const tagIds: string[] = [];
  for (const name of sourceTagNames ?? []) {
    const id = nameToId.get(normalizeTagName(name));
    if (id && !seen.has(id)) {
      seen.add(id);
      tagIds.push(id);
    }
  }
  return tagIds;
};

/** Source values that named no existing tag and so attached nothing. */
export const findDroppedSourceTagNames = (
  sourceTagNames: string[] | undefined,
  availableTags: TagOption[],
): string[] => {
  const known = new Set(availableTags.map(tag => normalizeTagName(tag.name)));
  return (sourceTagNames ?? []).filter(
    name => !known.has(normalizeTagName(name)),
  );
};

/**
 * Dropped values are worth reviewing periodically — a value that recurs
 * across imports is a candidate for a new tag, and the recipe id is what
 * lets those recipes be backfilled if the tag is created later — so each
 * drop is logged to the PostHog log pipeline with both pieces attached.
 * One line per value keeps the value itself a queryable attribute.
 */
export const logDroppedSourceTagNames = (
  recipeId: string,
  droppedNames: string[],
): void => {
  for (const name of droppedNames) {
    serverLog('info', 'Import source tag dropped', {
      event: 'recipe_import_source_tag_dropped',
      recipe_id: recipeId,
      dropped_tag_name: name,
    });
  }
};
