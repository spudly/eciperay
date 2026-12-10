/**
 * AI refusal / non-answer detection (#1058): when a page carries no
 * recipe content, the description-rewrite, description-generation, and
 * reword passes can answer with a refusal sentence ("I cannot rewrite
 * this as it does not contain a recipe description…") instead of the
 * empty response their prompts ask for. A refusal is not recipe prose:
 * it must never be persisted as a recipe's title or description, so
 * every pass that can produce one checks its output here and treats a
 * refusal as no output.
 */
const REFUSAL_PATTERNS: readonly RegExp[] = [
  /^\s*i (?:cannot|can't|can not|am unable to|am not able to)\b/i,
  /^\s*i'?m (?:sorry|unable)\b/i,
  /^\s*sorry,? (?:but )?i (?:cannot|can't|am unable)\b/i,
  /\bno recipe (?:content|description) was provided\b/i,
  /\bdoes not contain (?:a recipe|any recipe|a recipe description)\b/i,
  /\bdoes not contain any information describing the dish\b/i,
  /\bnot contain (?:a recipe|any recipe content)\b/i,
];

export const isAiRefusalText = (text: string | null | undefined): boolean => {
  if (!text) {
    return false;
  }
  const trimmed = text.trim();
  if (!trimmed) {
    return false;
  }
  return REFUSAL_PATTERNS.some(pattern => pattern.test(trimmed));
};
