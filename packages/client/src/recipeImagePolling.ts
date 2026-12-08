import {useEffect, useState} from 'react';

/**
 * Auto-generated recipe images (#879): when a recipe is saved without an
 * image, the server schedules image generation fire-and-forget after the
 * save response returns (#870), so the detail view the user lands on was
 * fetched before the image existed. The detail hosts use this module to
 * show the design system's pending-image skeleton and to poll the detail
 * query until the image arrives or the generation window expires.
 *
 * The expected image size is a HOST concern (Stephen, 2026-12-05): it
 * follows the generation request the server makes — currently 1536x1024
 * (see generateRecipeImageWithOpenAi's EXPECTED_IMAGE_WIDTH/HEIGHT,
 * which validates the model's output against the same numbers). The
 * width/height below are the client hosts' one source of truth for that
 * size: the aspect ratio passed to RecipeDetailPage is derived from
 * them, never restated, and the design system holds no constant of its
 * own (DS #1068). If the generation size changes, change it here and in
 * the server's generation request together.
 */
export const GENERATED_RECIPE_IMAGE_WIDTH = 1536;
export const GENERATED_RECIPE_IMAGE_HEIGHT = 1024;

/** The generated image's aspect ratio (width / height): currently 3/2. */
export const GENERATED_RECIPE_IMAGE_ASPECT_RATIO =
  GENERATED_RECIPE_IMAGE_WIDTH / GENERATED_RECIPE_IMAGE_HEIGHT;

/** How often a pending detail view re-checks the recipe for its image. */
export const RECIPE_IMAGE_POLL_INTERVAL_MS = 5_000;

/**
 * The generation window: auto-generation is scheduled at save time and
 * completes (or fails) well within ~2 minutes, so a recipe whose last
 * save is older than this is not a generation candidate — it either
 * already has its image or generation did not run for it, and polling
 * it would never find one.
 */
export const RECIPE_IMAGE_GENERATION_WINDOW_MS = 2 * 60_000;

/**
 * How far the recipe's timestamps may sit ahead of the viewer's clock
 * before the recipe stops counting as freshly saved: server and device
 * clocks are not perfectly in step, and a just-imported recipe must not
 * lose its pending state to a few seconds of skew.
 */
const RECIPE_IMAGE_CLOCK_SKEW_MS = 30_000;

/** The recipe fields the pending/polling decision reads. */
export type RecipeImagePollCandidate = {
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

/**
 * When the recipe's generation window closes, in epoch ms: the window
 * runs from the recipe's last save (creation or the latest update —
 * every save of a still-imageless recipe re-triggers generation), so
 * the deadline anchors to the later of the two timestamps. Null when
 * neither timestamp parses.
 */
export const recipeImageGenerationDeadline = (
  recipe: RecipeImagePollCandidate,
): number | null => {
  const savedAt = Math.max(
    Date.parse(recipe.createdAt),
    Date.parse(recipe.updatedAt),
  );
  return Number.isFinite(savedAt)
    ? savedAt + RECIPE_IMAGE_GENERATION_WINDOW_MS
    : null;
};

/**
 * Whether the recipe's auto-generated image may still be in flight at
 * `nowMs`: the recipe has no image yet AND its generation window is
 * still open. A recipe that already has an image, or whose window has
 * expired, is never pending — and never polled.
 */
export const isRecipeImagePending = (
  recipe: RecipeImagePollCandidate | null | undefined,
  nowMs: number = Date.now(),
): boolean => {
  if (!recipe || recipe.imageUrl) {
    return false;
  }
  const deadline = recipeImageGenerationDeadline(recipe);
  if (deadline === null) {
    return false;
  }
  const savedAt = deadline - RECIPE_IMAGE_GENERATION_WINDOW_MS;
  return (
    savedAt - nowMs <= RECIPE_IMAGE_CLOCK_SKEW_MS && nowMs < deadline
  );
};

/**
 * The `refetchInterval` value for a detail query: the poll interval
 * while the image is pending, `false` (no polling) otherwise — the
 * moment the image arrives the recipe carries an imageUrl, this turns
 * false, and polling stops on its own.
 */
export const recipeImageRefetchInterval = (
  recipe: RecipeImagePollCandidate | null | undefined,
  nowMs: number = Date.now(),
): number | false =>
  isRecipeImagePending(recipe, nowMs) ? RECIPE_IMAGE_POLL_INTERVAL_MS : false;

/**
 * The pending state for a detail host: `isRecipeImagePending` plus a
 * re-render scheduled at the window's close, so a recipe whose image
 * never arrives drops its skeleton when the window expires instead of
 * holding it until the next unrelated render.
 */
export const useRecipeImagePending = (
  recipe: RecipeImagePollCandidate | null | undefined,
): boolean => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const deadline = recipe ? recipeImageGenerationDeadline(recipe) : null;
  const pending = isRecipeImagePending(recipe, nowMs);

  useEffect(() => {
    if (!pending || deadline === null) {
      return;
    }
    const timer = setTimeout(() => {
      setNowMs(Date.now());
    }, Math.max(0, deadline - Date.now()));
    return () => {
      clearTimeout(timer);
    };
  }, [pending, deadline]);

  return pending;
};
