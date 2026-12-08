import {act, renderHook} from '@testing-library/react';

import {
  GENERATED_RECIPE_IMAGE_ASPECT_RATIO,
  GENERATED_RECIPE_IMAGE_HEIGHT,
  GENERATED_RECIPE_IMAGE_WIDTH,
  isRecipeImagePending,
  RECIPE_IMAGE_GENERATION_WINDOW_MS,
  RECIPE_IMAGE_POLL_INTERVAL_MS,
  recipeImageGenerationDeadline,
  recipeImageRefetchInterval,
  useRecipeImagePending,
  type RecipeImagePollCandidate,
} from './recipeImagePolling.js';

const SAVED_AT = Date.parse('2026-12-08T12:00:00.000Z');

const candidate = (
  overrides: Partial<RecipeImagePollCandidate> = {},
): RecipeImagePollCandidate => ({
  imageUrl: null,
  createdAt: new Date(SAVED_AT).toISOString(),
  updatedAt: new Date(SAVED_AT).toISOString(),
  ...overrides,
});

describe('generated image aspect ratio', () => {
  test('derives from the host generation size (1536x1024 → 3/2)', () => {
    expect(GENERATED_RECIPE_IMAGE_WIDTH).toBe(1536);
    expect(GENERATED_RECIPE_IMAGE_HEIGHT).toBe(1024);
    expect(GENERATED_RECIPE_IMAGE_ASPECT_RATIO).toBe(3 / 2);
  });
});

describe('isRecipeImagePending', () => {
  test('an imageless recipe inside the generation window is pending', () => {
    expect(isRecipeImagePending(candidate(), SAVED_AT)).toBe(true);
    expect(
      isRecipeImagePending(
        candidate(),
        SAVED_AT + RECIPE_IMAGE_GENERATION_WINDOW_MS - 1,
      ),
    ).toBe(true);
  });

  test('a recipe that already has an image is never pending', () => {
    expect(
      isRecipeImagePending(
        candidate({imageUrl: 'https://example.com/recipe.png'}),
        SAVED_AT,
      ),
    ).toBe(false);
  });

  test('polling stops when the window expires', () => {
    expect(
      isRecipeImagePending(
        candidate(),
        SAVED_AT + RECIPE_IMAGE_GENERATION_WINDOW_MS,
      ),
    ).toBe(false);
    expect(
      isRecipeImagePending(
        candidate(),
        SAVED_AT + RECIPE_IMAGE_GENERATION_WINDOW_MS + 60_000,
      ),
    ).toBe(false);
  });

  test('an old imageless recipe was never a candidate and is not pending', () => {
    const longAgo = new Date(SAVED_AT - 24 * 60 * 60_000).toISOString();
    expect(
      isRecipeImagePending(
        candidate({createdAt: longAgo, updatedAt: longAgo}),
        SAVED_AT,
      ),
    ).toBe(false);
  });

  test('a later save re-opens the window (generation re-triggers per save)', () => {
    const createdLongAgo = new Date(SAVED_AT - 24 * 60 * 60_000).toISOString();
    expect(
      isRecipeImagePending(candidate({createdAt: createdLongAgo}), SAVED_AT),
    ).toBe(true);
  });

  test('no recipe, or unparseable timestamps, are not pending', () => {
    expect(isRecipeImagePending(null, SAVED_AT)).toBe(false);
    expect(isRecipeImagePending(undefined, SAVED_AT)).toBe(false);
    expect(
      isRecipeImagePending(
        candidate({createdAt: 'not-a-date', updatedAt: 'not-a-date'}),
        SAVED_AT,
      ),
    ).toBe(false);
  });

  test('a save timestamp slightly ahead of the viewer clock still counts', () => {
    expect(isRecipeImagePending(candidate(), SAVED_AT - 10_000)).toBe(true);
    expect(isRecipeImagePending(candidate(), SAVED_AT - 60_000)).toBe(false);
  });
});

describe('recipeImageGenerationDeadline', () => {
  test('anchors to the later of createdAt and updatedAt, plus the window', () => {
    const updatedAt = new Date(SAVED_AT + 60_000).toISOString();
    expect(recipeImageGenerationDeadline(candidate({updatedAt}))).toBe(
      SAVED_AT + 60_000 + RECIPE_IMAGE_GENERATION_WINDOW_MS,
    );
  });

  test('is null when neither timestamp parses', () => {
    expect(
      recipeImageGenerationDeadline(
        candidate({createdAt: 'nope', updatedAt: 'nope'}),
      ),
    ).toBeNull();
  });
});

describe('recipeImageRefetchInterval', () => {
  test('polls on the interval while pending and not at all otherwise', () => {
    expect(recipeImageRefetchInterval(candidate(), SAVED_AT)).toBe(
      RECIPE_IMAGE_POLL_INTERVAL_MS,
    );
    expect(
      recipeImageRefetchInterval(
        candidate({imageUrl: 'https://example.com/recipe.png'}),
        SAVED_AT,
      ),
    ).toBe(false);
    expect(
      recipeImageRefetchInterval(
        candidate(),
        SAVED_AT + RECIPE_IMAGE_GENERATION_WINDOW_MS,
      ),
    ).toBe(false);
  });
});

describe('useRecipeImagePending', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(SAVED_AT);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('is pending for a fresh imageless recipe and clears at window expiry', () => {
    const {result} = renderHook(() => useRecipeImagePending(candidate()));
    expect(result.current).toBe(true);
    act(() => {
      jest.advanceTimersByTime(RECIPE_IMAGE_GENERATION_WINDOW_MS);
    });
    expect(result.current).toBe(false);
  });

  test('clears the moment the image arrives', () => {
    const {result, rerender} = renderHook(
      ({recipe}) => useRecipeImagePending(recipe),
      {initialProps: {recipe: candidate()}},
    );
    expect(result.current).toBe(true);
    rerender({
      recipe: candidate({imageUrl: 'https://example.com/recipe.png'}),
    });
    expect(result.current).toBe(false);
  });

  test('is not pending for a recipe with an image or an expired window', () => {
    const withImage = renderHook(() =>
      useRecipeImagePending(
        candidate({imageUrl: 'https://example.com/recipe.png'}),
      ),
    );
    expect(withImage.result.current).toBe(false);

    const longAgo = new Date(SAVED_AT - 24 * 60 * 60_000).toISOString();
    const stale = renderHook(() =>
      useRecipeImagePending(candidate({createdAt: longAgo, updatedAt: longAgo})),
    );
    expect(stale.result.current).toBe(false);
  });
});
