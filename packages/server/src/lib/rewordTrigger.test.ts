import {instructionsOrIngredientsChanged} from './rewordTrigger.js';

const base = {
  ingredients: [
    {name: 'carrots', quantity: 2, unit: null, notes: null},
    {name: 'yellow onion', quantity: 1, unit: null, notes: null},
  ],
  instructions: [{body: 'Add the vegetables and simmer.'}],
};

describe('instructionsOrIngredientsChanged (#1081 trigger condition)', () => {
  it('does not fire on a title-only edit (content identical)', () => {
    // A title-only edit carries the same ingredients/instructions;
    // only fields outside this comparison change.
    expect(instructionsOrIngredientsChanged(base, structuredClone(base))).toBe(false);
  });

  it('fires when an instruction body changes', () => {
    const next = structuredClone(base);
    next.instructions[0]!.body = 'Add the carrots and onion and simmer.';
    expect(instructionsOrIngredientsChanged(base, next)).toBe(true);
  });

  it('fires when an ingredient changes', () => {
    const next = structuredClone(base);
    next.ingredients[0]!.quantity = 3;
    expect(instructionsOrIngredientsChanged(base, next)).toBe(true);
  });

  it('fires when a step or ingredient is added or removed', () => {
    const next = structuredClone(base);
    next.instructions.push({body: 'Serve.'});
    expect(instructionsOrIngredientsChanged(base, next)).toBe(true);
    const fewer = structuredClone(base);
    fewer.ingredients.pop();
    expect(instructionsOrIngredientsChanged(base, fewer)).toBe(true);
  });
});
