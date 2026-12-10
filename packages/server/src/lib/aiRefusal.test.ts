import {isAiRefusalText} from './aiRefusal.js';

describe('isAiRefusalText (#1058)', () => {
  test('detects the refusal sentences stored by the empty imports', () => {
    expect(
      isAiRefusalText(
        'I cannot rewrite this as it does not contain a recipe description to work with.',
      ),
    ).toBe(true);
    expect(
      isAiRefusalText(
        'I cannot provide a rewritten description because no recipe content was provided to rewrite.',
      ),
    ).toBe(true);
    expect(
      isAiRefusalText(
        'I cannot provide a rewritten description because the original text does not contain any information describing the dish itself.',
      ),
    ).toBe(true);
  });

  test('detects other refusal openings', () => {
    expect(isAiRefusalText("I'm sorry, but I can't do that.")).toBe(true);
    expect(isAiRefusalText('Sorry, I am unable to help with that.')).toBe(
      true,
    );
    expect(
      isAiRefusalText('This page does not contain a recipe.'),
    ).toBe(true);
  });

  test('accepts ordinary recipe prose', () => {
    expect(
      isAiRefusalText('Pasta folded through a tomato and basil sauce.'),
    ).toBe(false);
    expect(isAiRefusalText('I love making this cake on Sundays.')).toBe(
      false,
    );
  });

  test('treats missing or blank text as no refusal', () => {
    expect(isAiRefusalText(null)).toBe(false);
    expect(isAiRefusalText(undefined)).toBe(false);
    expect(isAiRefusalText('')).toBe(false);
    expect(isAiRefusalText('   ')).toBe(false);
  });
});
