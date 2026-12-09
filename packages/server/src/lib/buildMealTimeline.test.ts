import {buildMealTimeline} from './buildMealTimeline.js';

describe('buildMealTimeline', () => {
  test('offsets shorter recipes to finish together', () => {
    const {totalDurationMin, steps} = buildMealTimeline([
      {
        recipeId: 'a',
        recipeTitle: 'A',
        recipeSortOrder: 0,
        instructionId: 'a1',
        stepNumber: 1,
        body: 'A1',
        durationMin: 10,
      },
      {
        recipeId: 'b',
        recipeTitle: 'B',
        recipeSortOrder: 1,
        instructionId: 'b1',
        stepNumber: 1,
        body: 'B1',
        durationMin: 30,
      },
    ]);
    expect(totalDurationMin).toBe(30);
    const aStep = steps.find(step => step.recipeId === 'a');
    const bStep = steps.find(step => step.recipeId === 'b');
    expect(aStep?.startOffsetMin).toBe(20);
    expect(bStep?.startOffsetMin).toBe(0);
  });

  test('carries step ingredient panels through unchanged (#963)', () => {
    const panel = {heading: 'For this step', lines: ['2 cups Flour']};
    const {steps} = buildMealTimeline([
      {
        recipeId: 'a',
        recipeTitle: 'A',
        recipeSortOrder: 0,
        instructionId: 'a1',
        stepNumber: 1,
        body: 'A1',
        durationMin: 10,
        ingredients: panel,
      },
      {
        recipeId: 'a',
        recipeTitle: 'A',
        recipeSortOrder: 0,
        instructionId: 'a2',
        stepNumber: 2,
        body: 'A2',
        durationMin: 5,
        ingredients: null,
      },
      {
        recipeId: 'a',
        recipeTitle: 'A',
        recipeSortOrder: 0,
        instructionId: 'a3',
        stepNumber: 3,
        body: 'A3',
        durationMin: 5,
      },
    ]);
    expect(steps.find(step => step.instructionId === 'a1')?.ingredients).toEqual(panel);
    expect(steps.find(step => step.instructionId === 'a2')).toHaveProperty('ingredients', null);
    expect(steps.find(step => step.instructionId === 'a3')).not.toHaveProperty('ingredients');
  });

  test('sorts same-offset steps by recipe order then step number', () => {
    const {steps} = buildMealTimeline([
      {
        recipeId: 'b',
        recipeTitle: 'B',
        recipeSortOrder: 1,
        instructionId: 'b2',
        stepNumber: 2,
        body: 'B2',
        durationMin: 5,
      },
      {
        recipeId: 'a',
        recipeTitle: 'A',
        recipeSortOrder: 0,
        instructionId: 'a1',
        stepNumber: 1,
        body: 'A1',
        durationMin: 5,
      },
    ]);
    expect(steps[0]?.recipeId).toBe('a');
    expect(steps[1]?.recipeId).toBe('b');
  });

  test('breaks ties by step number', () => {
    const {steps} = buildMealTimeline([
      {
        recipeId: 'a',
        recipeTitle: 'A',
        recipeSortOrder: 0,
        instructionId: 'a2',
        stepNumber: 2,
        body: 'A2',
        durationMin: 5,
      },
      {
        recipeId: 'a',
        recipeTitle: 'A',
        recipeSortOrder: 0,
        instructionId: 'a1',
        stepNumber: 1,
        body: 'A1',
        durationMin: 5,
      },
    ]);
    expect(steps[0]?.stepNumber).toBe(1);
    expect(steps[1]?.stepNumber).toBe(2);
  });

  test('orders zero-duration steps on the same offset by step number', () => {
    const {steps} = buildMealTimeline([
      {
        recipeId: 'a',
        recipeTitle: 'A',
        recipeSortOrder: 0,
        instructionId: 'a2',
        stepNumber: 2,
        body: 'A2',
        durationMin: 0,
      },
      {
        recipeId: 'a',
        recipeTitle: 'A',
        recipeSortOrder: 0,
        instructionId: 'a1',
        stepNumber: 1,
        body: 'A1',
        durationMin: 0,
      },
    ]);
    expect(steps[0]?.stepNumber).toBe(1);
    expect(steps[1]?.stepNumber).toBe(2);
  });
});
