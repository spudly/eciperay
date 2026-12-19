import type {Response} from 'supertest';

/**
 * A typed view of a supertest response body.
 *
 * Supertest types `Response.body` as `any`, so every assertion that reads a
 * field off a parsed JSON body (`res.body.plan`, `res.body[0].title`, …) is
 * an unsafe member access. The routes under test return many distinct body
 * shapes, so instead of a per-endpoint body type, this view declares every
 * field the server tests actually read — each resolving to another
 * `ResponseBody`, so nested reads (`body.session.phase`,
 * `body.recipes[0].tags[0].name`) stay typed at any depth — plus the
 * string/array members tests call directly (`slice`, `toString`, `length`)
 * with their real types.
 *
 * The fields are declared by name rather than via a string index signature
 * because the server tsconfig sets `noPropertyAccessFromIndexSignature`,
 * which makes dot access through an index signature a type error.
 *
 * Assertions compare the values with Jest matchers exactly as before —
 * this only gives the parsed body a type.
 */
export type ResponseBody = {
  // Declared as a literal property (not just the numeric index signature)
  // so element access is not widened to `| undefined` by
  // `noUncheckedIndexedAccess` — tests read the first element directly.
  0: ResponseBody;
  [index: number]: ResponseBody;
  length: number;
  slice: (start?: number, end?: number) => string;
  toString: () => string;
  aiLimit: ResponseBody;
  authorDisplayName: ResponseBody;
  authorId: ResponseBody;
  authorStarRating: ResponseBody;
  calories: ResponseBody;
  caloriesMax: ResponseBody;
  canonicalSlug: ResponseBody;
  changeSummary: ResponseBody;
  clonedFromRecipeId: ResponseBody;
  comments: ResponseBody;
  communityRating: ResponseBody;
  communityRatings: ResponseBody;
  created: ResponseBody;
  createdAt: ResponseBody;
  createdVia: ResponseBody;
  derivedRole: ResponseBody;
  discoveryScore: ResponseBody;
  duplicate: ResponseBody;
  dwellMs: ResponseBody;
  error: ResponseBody;
  errors: ResponseBody;
  exportedAt: ResponseBody;
  familyShareGrants: ResponseBody;
  flaggedRealContent: ResponseBody;
  followeeId: ResponseBody;
  formatVersion: ResponseBody;
  fromFollowee: ResponseBody;
  id: ResponseBody;
  image: ResponseBody;
  // Nullable: several import tests assert `body.imageUrl ?? null` is null,
  // so the field must admit null for that check to type as meaningful.
  imageUrl: ResponseBody | null;
  ingredient: ResponseBody;
  isAdmin: ResponseBody;
  isInternalTest: ResponseBody;
  issues: ResponseBody;
  items: ResponseBody;
  links: ResponseBody;
  message: ResponseBody;
  name: ResponseBody;
  notes: ResponseBody;
  notice: ResponseBody;
  nutritionGoals: ResponseBody;
  outcome: ResponseBody;
  ownedData: ResponseBody;
  paddleCustomerId: ResponseBody;
  page: ResponseBody;
  pageSize: ResponseBody;
  path: ResponseBody;
  perIngredient: ResponseBody;
  periodEndsAt: ResponseBody;
  phase: ResponseBody;
  plan: ResponseBody;
  preview: ResponseBody;
  proposedRecipe: ResponseBody;
  recipe: ResponseBody;
  recipeId: ResponseBody;
  recipeVersionId: ResponseBody;
  recipes: ResponseBody;
  recipientEmail: ResponseBody;
  recipientUserId: ResponseBody;
  reply: ResponseBody;
  requiredPlan: ResponseBody;
  addedIngredients: ResponseBody;
  addedSteps: ResponseBody;
  repairs: ResponseBody;
  resolvedCollectives: ResponseBody;
  rewordedSteps: ResponseBody;
  results: ResponseBody;
  satietyScoreMin: ResponseBody;
  savedByFollowee: ResponseBody;
  servings: ResponseBody;
  session: ResponseBody;
  shareGrants: ResponseBody;
  shareToken: ResponseBody;
  signal: ResponseBody;
  slugMismatch: ResponseBody;
  source: ResponseBody;
  sourceRecipeId: ResponseBody;
  status: ResponseBody;
  steps: ResponseBody;
  tags: ResponseBody;
  tips: ResponseBody;
  title: ResponseBody;
  token: ResponseBody;
  tokenPrefix: ResponseBody;
  total: ResponseBody;
  unlimited: ResponseBody;
  unreferencedIngredientIds: ResponseBody;
  updatedAt: ResponseBody;
  user: ResponseBody;
  userId: ResponseBody;
  users: ResponseBody;
  version: ResponseBody;
  versionId: ResponseBody;
  versionNumber: ResponseBody;
  viewerRating: ResponseBody;
  viewerRatingIsStale: ResponseBody;
  visibility: ResponseBody;
};

/**
 * Returns the response's parsed body typed as a {@link ResponseBody}. The
 * value is returned unchanged — this is a type-level view only.
 */
export const responseBody = (res: Response): ResponseBody =>
  res.body as ResponseBody;
