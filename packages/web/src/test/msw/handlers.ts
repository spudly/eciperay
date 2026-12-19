import {http, HttpResponse} from 'msw';

import {
  makeCookLog,
  makeRecipeDetail,
  makeRecipeVersionDetail,
  makeRecipeVersionSummary,
  VERSION_ID,
} from '../fixtures/recipe.js';

const API = 'http://localhost:8080';

const recipe = makeRecipeDetail();

type TagsFixtureTag = {
  id: string;
  userId: string | null;
  name: string;
  color: string;
  isPreset: boolean;
};

const defaultTagsFixture = (): TagsFixtureTag[] => [
  {
    id: 'tag-1',
    userId: null,
    name: 'Dinner',
    color: '#6366f1',
    isPreset: false,
  },
  {
    id: 'tag-2',
    userId: 'user-uuid-1',
    name: 'Quick',
    color: '#22c55e',
    isPreset: false,
  },
];

// The tags handlers are stateful so a PATCH is visible to the GET that
// follows it (a rename shows up on refetch, like the real API). Tests
// that mutate tags reset the fixture between tests.
let tagsFixture = defaultTagsFixture();

export const resetTagsFixture = (): void => {
  tagsFixture = defaultTagsFixture();
};

// Applies a PATCH body to the fixture tag, mirroring the server: only
// a caller-owned tag updates (tag-2 here; tag-1's userId is null), and
// fields the body does not mention are preserved. Returns the updated
// tag, or null when the real PATCH would 404.
export const applyTagsPatch = (
  id: string,
  body: {name?: string; color?: string},
): TagsFixtureTag | null => {
  const tag = tagsFixture.find(t => t.id === id);
  if (!tag || tag.userId === null) {
    return null;
  }
  if (body.name !== undefined) {
    tag.name = body.name;
  }
  if (body.color !== undefined) {
    tag.color = body.color;
  }
  return tag;
};

export const handlers = [
  http.get(`${API}/api/recipes`, ({request}) => {
    const url = new URL(request.url);
    const search = url.searchParams.get('search')?.trim();
    if (search && !recipe.title.toLowerCase().includes(search.toLowerCase())) {
      return HttpResponse.json([]);
    }
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const limit = Number(url.searchParams.get('limit') ?? 100);
    return HttpResponse.json([recipe].slice(offset, offset + limit));
  }),
  http.get(`${API}/api/recipes/shared-with-me`, ({request}) => {
    const url = new URL(request.url);
    const search = url.searchParams.get('search')?.trim();
    if (search && !'shared pasta'.includes(search.toLowerCase())) {
      return HttpResponse.json([]);
    }
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const limit = Number(url.searchParams.get('limit') ?? 100);
    const sharedRecipe = makeRecipeDetail({
      id: 'shared-recipe-1',
      userId: 'other-user',
      title: 'Shared Pasta',
      slug: 'shared-pasta',
      visibility: 'public',
    });
    return HttpResponse.json([sharedRecipe].slice(offset, offset + limit));
  }),
  // The authenticated detail endpoint serves the signed-in test
  // session's own recipe (#649: the unified host decides owner vs
  // non-owner from recipe.userId vs the session user, and the test
  // session is user-1 — see test/setup.ts), so the detail response
  // carries the session's user id as its owner.
  http.get(`${API}/api/recipes/:id`, ({params}) =>
    HttpResponse.json({
      ...recipe,
      id: params['id'],
      userId: 'user-1',
      communityRating: null,
      viewerRating: null,
      viewerRatingIsStale: false,
    }),
  ),
  http.get(`${API}/api/recipes/:id/comments`, () => HttpResponse.json([])),
  http.get(`${API}/api/public/recipes/:id/comments`, () =>
    HttpResponse.json([]),
  ),
  http.put(`${API}/api/recipes/:id/rating`, async ({params, request}) => {
    const body = (await request.json()) as {stars: number};
    return HttpResponse.json({
      ...recipe,
      id: params['id'],
      userId: 'user-1',
      viewerRating: body.stars,
      viewerRatingIsStale: false,
      communityRating: null,
    });
  }),
  http.delete(`${API}/api/recipes/:id/rating`, ({params}) =>
    HttpResponse.json({
      ...recipe,
      id: params['id'],
      userId: 'user-1',
      viewerRating: null,
      viewerRatingIsStale: false,
      communityRating: null,
    }),
  ),
  http.post(`${API}/api/recipes/:id/comments`, async ({request}) => {
    const body = (await request.json()) as {body: string};
    return HttpResponse.json(
      {
        id: 'comment-1',
        recipeId: 'recipe-uuid-1',
        authorUserId: 'user-uuid-1',
        authorDisplayName: 'Test User',
        body: body.body,
        contentRevision: 1,
        isStale: false,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
      {status: 201},
    );
  }),
  http.get(`${API}/api/public/recipes`, ({request}) => {
    const url = new URL(request.url);
    const search = url.searchParams.get('search')?.trim();
    const discoveryRecipe = {
      id: 'public-recipe-1',
      slug: 'shared-pasta',
      title: search ? `Shared ${search}` : 'Shared Pasta',
      description: 'A public recipe',
      servings: 4,
      prepTimeMin: 10,
      cookTimeMin: 25,
      imageUrl: null,
      visibility: 'public' as const,
      authorDisplayName: 'Chef Alex',
      updatedAt: '2024-01-01T00:00:00.000Z',
      tags: [],
      communityRating: null,
      satietyScore: null,
      nutritionStatus: null,
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
    };
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const limit = Number(url.searchParams.get('limit') ?? 100);
    return HttpResponse.json([discoveryRecipe].slice(offset, offset + limit));
  }),
  // The signed-in ranked discovery feed (#794 tranche 2): the same
  // recipe the public handler serves, in the feed's shape (author id
  // + ranking facts), paged the same way.
  http.get(`${API}/api/discovery/feed`, ({request}) => {
    const url = new URL(request.url);
    const feedRecipe = {
      id: 'public-recipe-1',
      slug: 'shared-pasta',
      title: 'Shared Pasta',
      description: 'A public recipe',
      servings: 4,
      prepTimeMin: 10,
      cookTimeMin: 25,
      totalTimeMin: null,
      imageUrl: null,
      visibility: 'public' as const,
      authorDisplayName: 'Chef Alex',
      authorId: 'chef-alex-user-id',
      updatedAt: '2024-01-01T00:00:00.000Z',
      tags: [],
      communityRating: null,
      satietyScore: null,
      nutritionStatus: null,
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
      discoveryScore: 3,
      fromFollowee: false,
      savedByFollowee: false,
    };
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const limit = Number(url.searchParams.get('limit') ?? 100);
    return HttpResponse.json([feedRecipe].slice(offset, offset + limit));
  }),
  http.get(`${API}/api/discovery/following`, () => HttpResponse.json([])),
  // The viewer's hidden and show-less lists (#794 T4): the discovery
  // card actions load both to derive their pressed states; the
  // default viewer has hidden and shown-less nothing.
  http.get(`${API}/api/discovery/hidden`, () => HttpResponse.json([])),
  http.get(`${API}/api/discovery/show-less`, () => HttpResponse.json([])),
  http.get(`${API}/api/public/recipes/:id`, ({params}) => {
    const {userId: _userId, ...publicRecipe} = recipe;
    return HttpResponse.json({
      recipe: {...publicRecipe, id: params['id'], visibility: 'public'},
      canonicalSlug: recipe.slug,
      communityRating: null,
      viewerRating: null,
      viewerRatingIsStale: false,
    });
  }),
  http.get(`${API}/api/public/recipes/:id/:slug`, ({params}) => {
    const {userId: _userId, ...publicRecipe} = recipe;
    const slug = params['slug'] as string;
    const slugMismatch = slug !== recipe.slug;
    return HttpResponse.json({
      recipe: {...publicRecipe, id: params['id'], visibility: 'public'},
      canonicalSlug: recipe.slug,
      communityRating: null,
      viewerRating: null,
      viewerRatingIsStale: false,
      ...(slugMismatch ? {slugMismatch: true} : {}),
    });
  }),
  http.post(`${API}/api/recipes`, async ({request}) => {
    const body = (await request.json()) as object;
    return HttpResponse.json({
      ...recipe,
      ...body,
      id: 'new-recipe-id',
      recipeId: 'new-recipe-id',
      versionId: VERSION_ID,
    });
  }),
  http.put(`${API}/api/recipes/:id`, async ({params, request}) => {
    const body = (await request.json()) as object;
    return HttpResponse.json({...recipe, id: params['id'], ...body});
  }),

  http.delete(
    `${API}/api/recipes/:id`,
    () => new HttpResponse(null, {status: 204}),
  ),
  http.post(`${API}/api/recipes/:id/clone`, ({params}) =>
    HttpResponse.json(
      {
        ...recipe,
        id: 'cloned-recipe-id',
        recipeId: 'cloned-recipe-id',
        userId: 'user-uuid-1',
        visibility: 'private',
        clonedFromRecipeId: params['id'],
        versionId: VERSION_ID,
      },
      {status: 201},
    ),
  ),
  http.get(`${API}/api/recipes/:id/versions`, () =>
    HttpResponse.json([makeRecipeVersionSummary()]),
  ),
  http.get(`${API}/api/recipes/:id/versions/:versionId`, ({params}) =>
    HttpResponse.json(
      makeRecipeVersionDetail({
        id: params['versionId'] as string,
        recipeId: params['id'] as string,
      }),
    ),
  ),
  http.post(`${API}/api/recipes/:id/versions`, ({params}) =>
    HttpResponse.json(
      makeRecipeVersionDetail({
        id: 'version-draft-1',
        recipeId: params['id'] as string,
        versionNumber: 2,
        derivedRole: 'draft',
        isEditable: true,
        childVersionCount: 0,
        changeSummary: 'Manual tweak',
      }),
      {status: 201},
    ),
  ),
  http.put(
    `${API}/api/recipes/:id/versions/:versionId`,
    async ({params, request}) => {
      const body = (await request.json()) as object;
      return HttpResponse.json(
        makeRecipeVersionDetail({
          id: params['versionId'] as string,
          recipeId: params['id'] as string,
          ...body,
        }),
      );
    },
  ),
  http.post(`${API}/api/recipes/:id/versions/:versionId/activate`, ({params}) =>
    HttpResponse.json({...recipe, id: params['id']}),
  ),
  http.post(`${API}/api/recipes/:id/versions/ai`, async ({request}) => {
    const body = (await request.json()) as {prompt: string};
    const version = makeRecipeVersionDetail({
      id: 'version-ai-1',
      versionNumber: 2,
      derivedRole: 'draft',
      isEditable: true,
      childVersionCount: 0,
      changeSummary: `Tweak: ${body.prompt}`,
    });
    return HttpResponse.json(
      {versionId: version.id, changeSummary: version.changeSummary, version},
      {status: 201},
    );
  }),
  http.post(`${API}/api/recipes/:id/tweak-ai-sessions`, async ({request}) => {
    const body = (await request.json()) as {prompt: string};
    const plan = `Plan for: ${body.prompt}`;
    return HttpResponse.json(
      {
        session: {
          id: 'session-1',
          recipeId: 'recipe-uuid-1',
          phase: 'planning',
          messages: [
            {role: 'user', content: body.prompt},
            {role: 'assistant', content: plan},
          ],
          approvedPlan: null,
          proposedRecipe: null,
          parentVersionId: VERSION_ID,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
        plan,
      },
      {status: 201},
    );
  }),
  http.post(
    `${API}/api/recipes/:id/tweak-ai-sessions/:sessionId/messages`,
    async ({request}) => {
      const body = (await request.json()) as {content: string};
      return HttpResponse.json({
        session: {
          id: 'session-1',
          recipeId: 'recipe-uuid-1',
          phase: 'planning',
          messages: [
            {role: 'user', content: 'make it spicier'},
            {role: 'assistant', content: 'Plan for: make it spicier'},
            {role: 'user', content: body.content},
            {role: 'assistant', content: `Refined: ${body.content}`},
          ],
          approvedPlan: null,
          proposedRecipe: null,
          parentVersionId: VERSION_ID,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
        reply: `Refined: ${body.content}`,
      });
    },
  ),
  http.post(`${API}/api/recipes/:id/tweak-ai-sessions/:sessionId/cancel`, () =>
    HttpResponse.json({
      session: {
        id: 'session-1',
        recipeId: 'recipe-uuid-1',
        phase: 'cancelled',
        messages: [],
        approvedPlan: null,
        proposedRecipe: null,
        parentVersionId: VERSION_ID,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    }),
  ),
  http.post(
    `${API}/api/recipes/:id/tweak-ai-sessions/:sessionId/approve-plan`,
    () => {
      const preview = {
        title: 'Updated Recipe',
        description: 'A tasty update',
        servings: 4,
        prepTimeMin: 10,
        cookTimeMin: 20,
        ingredients: [
          {
            sortOrder: 0,
            name: 'pasta',
            quantity: 400,
            unit: 'g',
            notes: null,
            isOptional: false,
          },
        ],
        instructions: [{stepNumber: 1, body: 'Cook pasta'}],
        tagIds: [],
        imageUrl: null,
        sourceUrl: null,
      };
      return HttpResponse.json({
        session: {
          id: 'session-1',
          recipeId: 'recipe-uuid-1',
          phase: 'preview_ready',
          messages: [],
          approvedPlan: 'Approved plan',
          proposedRecipe: preview,
          parentVersionId: VERSION_ID,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
        changeSummary: 'Tweak',
        preview,
      });
    },
  ),
  http.post(
    `${API}/api/recipes/:id/tweak-ai-sessions/:sessionId/implement`,
    () =>
      HttpResponse.json({
        session: {
          id: 'session-1',
          recipeId: 'recipe-uuid-1',
          phase: 'preview_ready',
          messages: [],
          approvedPlan: 'Approved plan',
          proposedRecipe: {
            title: 'Updated Recipe',
            ingredients: [],
            instructions: [],
          },
          parentVersionId: VERSION_ID,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
        changeSummary: 'Tweak',
        preview: {title: 'Updated Recipe', ingredients: [], instructions: []},
      }),
  ),
  http.post(
    `${API}/api/recipes/:id/tweak-ai-sessions/:sessionId/create-version`,
    () => {
      const version = makeRecipeVersionDetail({
        id: 'version-ai-1',
        versionNumber: 2,
        derivedRole: 'draft',
        isEditable: true,
        childVersionCount: 0,
      });
      return HttpResponse.json(
        {
          session: {
            id: 'session-1',
            recipeId: 'recipe-uuid-1',
            phase: 'completed',
            messages: [],
            approvedPlan: 'Approved plan',
            proposedRecipe: null,
            parentVersionId: VERSION_ID,
            createdAt: '2024-01-01T00:00:00.000Z',
            updatedAt: '2024-01-01T00:00:00.000Z',
          },
          versionId: version.id,
          version,
        },
        {status: 201},
      );
    },
  ),
  http.get(`${API}/api/recipes/:id/versions/:versionId/cooks`, () =>
    HttpResponse.json([makeCookLog()]),
  ),
  http.post(
    `${API}/api/recipes/:id/versions/:versionId/cooks`,
    async ({request}) => {
      const body = (await request.json()) as object;
      return HttpResponse.json({...makeCookLog(), ...body}, {status: 201});
    },
  ),
  http.delete(
    `${API}/api/recipes/:id/versions/:versionId/cooks/:cookLogId`,
    () => new HttpResponse(null, {status: 204}),
  ),
  http.post(`${API}/api/recipes/import/url`, () =>
    HttpResponse.json({
      ...recipe,
      id: 'imported-id',
      recipeId: 'imported-id',
      versionId: VERSION_ID,
    }),
  ),
  http.post(`${API}/api/recipes/import/image`, () =>
    HttpResponse.json({
      ...recipe,
      id: 'imported-image-id',
      recipeId: 'imported-image-id',
      versionId: VERSION_ID,
    }),
  ),
  http.post(`${API}/api/recipes/import/text`, () =>
    HttpResponse.json({
      ...recipe,
      id: 'imported-text-id',
      recipeId: 'imported-text-id',
      versionId: VERSION_ID,
    }),
  ),
  http.post(`${API}/api/recipes/import/ai/sessions`, async ({request}) => {
    const body = (await request.json()) as {prompt: string};
    const plan = `Plan for: ${body.prompt}`;
    return HttpResponse.json(
      {
        session: {
          id: 'create-session-1',
          phase: 'planning',
          messages: [
            {role: 'user', content: body.prompt},
            {role: 'assistant', content: plan},
          ],
          approvedPlan: null,
          proposedRecipe: null,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
        plan,
      },
      {status: 201},
    );
  }),
  http.post(
    `${API}/api/recipes/import/ai/sessions/:sessionId/approve-plan`,
    () => {
      const preview = {
        title: 'AI Generated Pasta',
        description: 'A quick pasta dish.',
        servings: 4,
        prepTimeMin: 10,
        cookTimeMin: 20,
        ingredients: [
          {
            sortOrder: 0,
            name: 'pasta',
            quantity: 400,
            unit: 'g',
            notes: null,
            isOptional: false,
          },
        ],
        instructions: [{stepNumber: 1, body: 'Cook pasta'}],
        tagIds: [],
        imageUrl: null,
        sourceUrl: null,
      };
      return HttpResponse.json({
        session: {
          id: 'create-session-1',
          phase: 'preview_ready',
          messages: [],
          approvedPlan: 'Approved plan',
          proposedRecipe: preview,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
        changeSummary: 'Generated recipe',
        preview,
      });
    },
  ),
  http.post(
    `${API}/api/recipes/import/ai/sessions/:sessionId/create-recipe`,
    () =>
      HttpResponse.json(
        {
          session: {
            id: 'create-session-1',
            phase: 'completed',
            messages: [],
            approvedPlan: 'Approved plan',
            proposedRecipe: null,
            createdAt: '2024-01-01T00:00:00.000Z',
            updatedAt: '2024-01-01T00:00:00.000Z',
          },
          recipeId: 'imported-ai-id',
          versionId: VERSION_ID,
          recipe: {...recipe, id: 'imported-ai-id', recipeId: 'imported-ai-id'},
        },
        {status: 201},
      ),
  ),
  http.post(`${API}/api/recipes/:id/import/accept`, ({params}) =>
    HttpResponse.json({...recipe, id: params['id']}),
  ),
  http.post(`${API}/api/recipes/:id/import/start-edits`, () => {
    const version = makeRecipeVersionDetail({
      id: 'version-draft-2',
      versionNumber: 2,
      derivedRole: 'draft',
      isEditable: true,
      createdVia: 'import_review',
      changeSummary: 'Import review edits',
    });
    return HttpResponse.json(version, {status: 201});
  }),
  http.post(`${API}/api/recipes/export`, async ({request}) => {
    const body = (await request.json()) as {recipeIds: string[]};
    return HttpResponse.json({
      formatVersion: 1,
      exportedAt: '2024-01-01T00:00:00.000Z',
      recipes: body.recipeIds.map(() => ({
        title: recipe.title,
        description: recipe.description,
        servings: recipe.servings,
        prepTimeMin: recipe.prepTimeMin,
        cookTimeMin: recipe.cookTimeMin,
        sourceUrl: recipe.sourceUrl,
        tags: recipe.tags.map(tag => ({name: tag.name, color: tag.color})),
        ingredients: recipe.ingredients.map(
          ({sortOrder, name, quantity, unit, notes, isOptional}) => ({
            sortOrder,
            name,
            quantity,
            unit,
            notes,
            isOptional,
          }),
        ),
        instructions: recipe.instructions.map(({stepNumber, body: text}) => ({
          stepNumber,
          body: text,
        })),
      })),
    });
  }),
  http.post(`${API}/api/recipes/import/bulk`, async ({request}) => {
    const body = (await request.json()) as {recipes: {title: string}[]};
    return HttpResponse.json({
      created: body.recipes.map((item, index) => ({
        id: `imported-${index}`,
        title: item.title,
      })),
      errors: [],
    });
  }),
  http.get(`${API}/api/recipes/:id/ai/nutrition`, () =>
    HttpResponse.json({
      servings: 4,
      calories: 250,
      proteinG: 10,
      carbsG: 30,
      fatG: 8,
      fiberG: 2,
      sugarG: null,
      sodiumMg: 400,
      disclaimer: 'Estimates only',
    }),
  ),
  http.get(`${API}/api/recipes/:id/ai/substitutions`, () =>
    HttpResponse.json([
      {ingredient: 'Salt', suggestions: ['Soy sauce', 'Miso']},
    ]),
  ),
  http.post(`${API}/api/recipes/ai/generate-image`, () =>
    HttpResponse.json({imageBase64: 'aGVsbG8=', contentType: 'image/png'}),
  ),
  http.post(`${API}/api/recipes/ai/generate-description`, () =>
    HttpResponse.json({description: 'A delicious AI-generated description.'}),
  ),
  http.get(`${API}/api/tags`, () => HttpResponse.json(tagsFixture)),
  http.post(`${API}/api/tags`, async ({request}) => {
    const body = (await request.json()) as {name: string; color: string};
    return HttpResponse.json({
      id: 'tag-new',
      userId: 'user-uuid-1',
      name: body.name,
      color: body.color,
      isPreset: false,
    });
  }),
  http.patch(`${API}/api/tags/:id`, async ({request, params}) => {
    const body = (await request.json()) as {name?: string; color?: string};
    const tag = applyTagsPatch(String(params['id']), body);
    if (!tag) {
      return HttpResponse.json({error: 'Tag not found'}, {status: 404});
    }
    return HttpResponse.json(tag);
  }),
  http.delete(
    `${API}/api/tags/:id`,
    () => new HttpResponse(null, {status: 204}),
  ),
  http.post(
    `${API}/api/auth/sync`,
    () => new HttpResponse(null, {status: 204}),
  ),
  // The test user is an admin (#621) so the Tags UI stays reachable
  // in the suites that exercise it; admin-gate tests override this
  // handler with isAdmin: false.
  http.get(`${API}/api/auth/me`, () =>
    HttpResponse.json({
      id: 'user-1',
      supabaseUid: 'user-1',
      email: 'test@example.com',
      displayName: 'Test User',
      isAdmin: true,
      createdAt: '2024-01-01T00:00:00.000Z',
    }),
  ),
  // The admin queues (#831, #978): empty by default — the #984 R4
  // SSR loaders prefetch both endpoints, so the shared handlers
  // must answer them; suites that exercise the pages override
  // these with populated fixtures.
  http.get(`${API}/api/admin/data-quality`, () =>
    HttpResponse.json({items: [], nutritionMatches: []}),
  ),
  http.get(`${API}/api/admin/users`, () =>
    HttpResponse.json({users: [], total: 0, page: 1, pageSize: 1000}),
  ),
  http.get(`${API}/api/account/export`, () =>
    HttpResponse.json({
      formatVersion: 1,
      exportedAt: '2024-01-01T00:00:00.000Z',
      profile: {
        email: 'test@example.com',
        displayName: null,
        createdAt: '2024-01-01T00:00:00.000Z',
      },
      nutritionGoals: {
        caloriesMin: null,
        caloriesMax: null,
        proteinGMin: null,
        proteinGMax: null,
        carbsGMin: null,
        carbsGMax: null,
        fatGMin: null,
        fatGMax: null,
        satietyScoreMin: null,
        satietyScoreMax: null,
      },
      recipes: [],
      shareGrants: [],
      familyShareGrants: [],
      communityRatings: [],
      comments: [],
    }),
  ),
  http.get(`${API}/api/account/entitlement`, () =>
    HttpResponse.json({
      plan: 'free',
      status: null,
      aiUsed: 0,
      aiLimit: 25,
      periodEndsAt: null,
      paddleCustomerId: null,
      cancelAtPeriodEnd: false,
    }),
  ),
  http.post(`${API}/api/account/entitlement/refresh`, () =>
    HttpResponse.json({
      plan: 'free',
      status: null,
      aiUsed: 0,
      aiLimit: 25,
      periodEndsAt: null,
      paddleCustomerId: null,
      cancelAtPeriodEnd: false,
    }),
  ),
  http.post(`${API}/api/billing/portal-link`, () =>
    HttpResponse.json({url: 'https://portal.example/session'}),
  ),
  http.get(`${API}/api/account/nutrition-goals`, () =>
    HttpResponse.json({
      caloriesMin: null,
      caloriesMax: null,
      proteinGMin: null,
      proteinGMax: null,
      carbsGMin: null,
      carbsGMax: null,
      fatGMin: null,
      fatGMax: null,
      satietyScoreMin: null,
      satietyScoreMax: null,
    }),
  ),
  http.put(`${API}/api/account/nutrition-goals`, async ({request}) =>
    HttpResponse.json(await request.json()),
  ),
  http.get(`${API}/api/account/author-display`, () =>
    HttpResponse.json({displayName: 'Test User', showOnPublicRecipes: true}),
  ),
  http.put(`${API}/api/account/author-display`, async ({request}) =>
    HttpResponse.json(await request.json()),
  ),
  http.get(`${API}/api/account/personal-access-tokens`, () =>
    HttpResponse.json([]),
  ),
  http.post(`${API}/api/account/personal-access-tokens`, async ({request}) => {
    const body = (await request.json()) as {name?: string};
    // Mirror the production schema: blank names are rejected with 400.
    if (!body.name?.trim()) {
      return HttpResponse.json({error: 'Validation failed'}, {status: 400});
    }
    return HttpResponse.json(
      {
        id: 'token-uuid-1',
        name: body.name,
        tokenPrefix: 'ecp_testprefix',
        createdAt: '2026-10-12T00:00:00.000Z',
        lastUsedAt: null,
        revokedAt: null,
        token: 'ecp_testprefix_testsecret',
      },
      {status: 201},
    );
  }),
  http.delete(
    `${API}/api/account/personal-access-tokens/:id`,
    () => new HttpResponse(null, {status: 204}),
  ),
  http.get(`${API}/api/discovery/saved`, () => HttpResponse.json([])),
  http.delete(`${API}/api/discovery/recipes/:id/show-less`, () =>
    HttpResponse.json(null, {status: 204}),
  ),
  http.delete(`${API}/api/discovery/hidden/:id`, () =>
    HttpResponse.json(null, {status: 204}),
  ),
  http.get(`${API}/api/account/family-sharing`, () => HttpResponse.json([])),
  http.post(`${API}/api/account/family-sharing`, async ({request}) => {
    const body = (await request.json()) as {email?: string};
    if (!body.email?.trim()) {
      return HttpResponse.json({error: 'Validation failed'}, {status: 400});
    }
    return HttpResponse.json(
      {
        ownerUserId: 'user-uuid-1',
        recipientUserId: 'recipient-uuid-1',
        recipientEmail: body.email,
        recipientDisplayName: null,
        createdAt: '2026-11-20T00:00:00.000Z',
      },
      {status: 201},
    );
  }),
  http.delete(
    `${API}/api/account/family-sharing/:recipientUserId`,
    () => new HttpResponse(null, {status: 204}),
  ),
  http.get(`${API}/api/meals`, () => HttpResponse.json([])),
  http.get(`${API}/api/meals/:id`, ({params}) =>
    HttpResponse.json({
      id: params['id'],
      userId: 'user-uuid-1',
      title: 'Sunday Dinner',
      notes: null,
      memberCount: 1,
      recipeCount: 1,
      nutrition: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      members: [
        {
          recipeId: 'recipe-uuid-1',
          sortOrder: 0,
          servings: 4,
          title: 'Test Recipe',
          imageUrl: null,
          recipeServings: 4,
          accessLost: false,
          satietyScore: null,
          nutritionStatus: null,
          calories: null,
          proteinG: null,
          carbsG: null,
          fatG: null,
        },
      ],
    }),
  ),
  http.get(`${API}/api/meals/:id/cook-plan`, ({params}) =>
    HttpResponse.json({
      mealId: params['id'],
      totalDurationMin: 10,
      timingStatus: 'ready',
      steps: [
        {
          recipeId: 'recipe-uuid-1',
          recipeTitle: 'Test Recipe',
          instructionId: 'instr-1',
          stepNumber: 1,
          body: 'Mix dry ingredients',
          durationMin: 10,
          startOffsetMin: 0,
          endOffsetMin: 10,
        },
      ],
    }),
  ),
  http.get(`${API}/api/meal-plans`, () => HttpResponse.json([])),
  http.get(`${API}/api/meal-plans/:id`, ({params}) =>
    HttpResponse.json({
      id: params['id'],
      userId: 'user-uuid-1',
      title: 'This week',
      notes: null,
      startsOn: '2026-01-01',
      endsOn: '2026-01-07',
      entryCount: 0,
      nutrition: null,
      goalProgress: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      entries: [],
    }),
  ),
  http.get(`${API}/api/meal-plans/:id/shopping-list`, () =>
    HttpResponse.json([
      {
        key: 'flour',
        name: 'Flour',
        quantity: 2,
        unit: 'cups',
        isOptional: false,
        sources: [],
      },
    ]),
  ),
  http.delete(
    `${API}/api/account`,
    () => new HttpResponse(null, {status: 204}),
  ),
];
