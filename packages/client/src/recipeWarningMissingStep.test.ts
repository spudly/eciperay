import {collectMissingStepWarnings} from './recipeWarningMissingStep.js';

const ing = (id: string, name: string) => ({id, name});
const step = (
  id: string,
  body: string,
  stepNumber: number,
  ingredientReferences: string[] = [],
) => ({id, body, stepNumber, ingredientReferences});

describe('collectMissingStepWarnings (#1083)', () => {
  test('signal (a): an unmentioned sauce ingredient implies its making step was dropped', () => {
    const warnings = collectMissingStepWarnings(
      [ing('i-1', 'flour'), ing('i-2', 'tomato sauce')],
      [step('s-1', 'Knead the flour into a dough.', 1, ['i-1'])],
    );
    expect(warnings).toEqual([
      {
        kind: 'missing-step',
        preparationTerm: 'sauce',
        ingredientId: 'i-2',
        ingredientName: 'tomato sauce',
      },
    ]);
  });

  test('signal (a): a link-less version never warns', () => {
    expect(
      collectMissingStepWarnings(
        [ing('i-1', 'pizza dough')],
        [step('s-1', 'Bake for 10 minutes.', 1)],
      ),
    ).toEqual([]);
  });

  test('signal (a): an unmentioned non-preparation ingredient does not warn', () => {
    expect(
      collectMissingStepWarnings(
        [ing('i-1', 'flour'), ing('i-2', 'cocoa powder')],
        [step('s-1', 'Whisk the flour.', 1, ['i-1'])],
      ),
    ).toEqual([]);
  });

  test('signal (b): a step referencing a sauce no step makes warns with the step implicated', () => {
    const warnings = collectMissingStepWarnings(
      [ing('i-1', 'pasta')],
      [
        step('s-1', 'Boil the pasta.', 1, ['i-1']),
        step('s-2', 'Pour the sauce over the pasta.', 2, ['i-1']),
      ],
    );
    expect(warnings).toEqual([
      {
        kind: 'missing-step',
        preparationTerm: 'sauce',
        instructionId: 's-2',
        stepNumber: 2,
      },
    ]);
  });

  test('signal (b): a listed sauce ingredient is implicated when a step uses a sauce no step makes', () => {
    const warnings = collectMissingStepWarnings(
      [ing('i-1', 'pasta'), ing('i-2', 'tomato sauce')],
      [
        step('s-1', 'Boil the pasta.', 1, ['i-1']),
        step('s-2', 'Pour the sauce over the pasta.', 2, ['i-1', 'i-2']),
      ],
    );
    expect(warnings).toEqual([
      {
        kind: 'missing-step',
        preparationTerm: 'sauce',
        ingredientId: 'i-2',
        ingredientName: 'tomato sauce',
        instructionId: 's-2',
        stepNumber: 2,
      },
    ]);
  });

  test('signal (b): a recipe that makes its sauce never warns', () => {
    expect(
      collectMissingStepWarnings(
        [ing('i-1', 'tomatoes'), ing('i-2', 'pasta')],
        [
          step('s-1', 'Whisk the tomatoes into a sauce.', 1, ['i-1']),
          step('s-2', 'Pour the sauce over the pasta.', 2, ['i-2']),
        ],
      ),
    ).toEqual([]);
  });

  test('signal (a): two unmentioned ingredients sharing a preparation term warn once', () => {
    const warnings = collectMissingStepWarnings(
      [
        ing('i-1', 'flour'),
        ing('i-2', 'tomato sauce'),
        ing('i-3', 'cheese sauce'),
      ],
      [step('s-1', 'Knead the flour into a dough.', 1, ['i-1'])],
    );
    expect(warnings).toEqual([
      {
        kind: 'missing-step',
        preparationTerm: 'sauce',
        ingredientId: 'i-2',
        ingredientName: 'tomato sauce',
      },
    ]);
  });

  test('signal (b): stirring the sauce as a workpiece does not count as using a finished preparation', () => {
    expect(
      collectMissingStepWarnings(
        [ing('i-1', 'pasta')],
        [
          step('s-1', 'Boil the pasta.', 1, ['i-1']),
          step('s-2', 'Stir the sauce until it thickens.', 2, ['i-1']),
        ],
      ),
    ).toEqual([]);
  });

  test('signal (a): instructions without stored references are treated as referencing nothing', () => {
    expect(
      collectMissingStepWarnings(
        [ing('i-1', 'pizza dough')],
        [{id: 's-1', body: 'Bake for 10 minutes.', stepNumber: 1}],
      ),
    ).toEqual([]);
  });

  test('one warning per preparation term across both signals', () => {
    const warnings = collectMissingStepWarnings(
      [ing('i-1', 'flour'), ing('i-2', 'marinade')],
      [
        step('s-1', 'Mix the flour.', 1, ['i-1']),
        step('s-2', 'Coat the chicken in the marinade.', 2),
      ],
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.preparationTerm).toBe('marinade');
  });
});
