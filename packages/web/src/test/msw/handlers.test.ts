import {eciperay} from '../../lib/api.js';

describe('msw handlers', () => {
  test('covers versioning and import endpoints', async () => {
    const version = await eciperay.versions.create('recipe-uuid-1');
    expect(version.id).toBeTruthy();
    const activated = await eciperay.versions.activate(
      'recipe-uuid-1',
      'version-uuid-1',
    );
    expect(activated.id).toBe('recipe-uuid-1');
    const started = await eciperay.createAi.start('quick pasta');
    expect(started.session.id).toBeTruthy();
    const createApproved =
      await eciperay.createAi.approvePlan('create-session-1');
    expect(createApproved.session.phase).toBe('preview_ready');
    const created = await eciperay.createAi.createRecipe('create-session-1');
    expect(created.recipeId).toBeTruthy();
    const accepted = await eciperay.recipes.acceptImport('recipe-uuid-1');
    expect(accepted.id).toBe('recipe-uuid-1');
    const draft = await eciperay.versions.startImportEdits('recipe-uuid-1');
    expect(draft.versionNumber).toBe(2);
    const cookLog = await eciperay.cookLogs.create(
      'recipe-uuid-1',
      'version-uuid-1',
      {notes: 'Great'},
    );
    expect(cookLog.notes).toBe('Great');
    const tweaked = await eciperay.versions.tweakWithAi(
      'recipe-uuid-1',
      'make it spicier',
    );
    expect(tweaked.versionId).toBe('version-ai-1');
    expect(tweaked.changeSummary).toContain('make it spicier');
    const tweakApproved = await eciperay.tweakAi.approvePlan(
      'recipe-uuid-1',
      'session-1',
    );
    expect(tweakApproved.session.phase).toBe('preview_ready');
    expect(tweakApproved.preview.title).toBe('Updated Recipe');
    const implemented = await eciperay.tweakAi.implement(
      'recipe-uuid-1',
      'session-1',
    );
    expect(implemented.preview.title).toBe('Updated Recipe');
  });

  test('covers public recipe read endpoints', async () => {
    const listed = await eciperay.recipes.listPublic({search: 'pasta'});
    expect(listed[0]?.title).toBe('Shared pasta');
    expect(listed[0]?.authorDisplayName).toBe('Chef Alex');
    const unfiltered = await eciperay.recipes.listPublic();
    expect(unfiltered[0]?.title).toBe('Shared Pasta');
    const byId = await eciperay.recipes.getPublic('recipe-uuid-1');
    expect(byId.recipe.title).toBe('Test Recipe');
    const bySlug = await eciperay.recipes.getPublic('recipe-uuid-1', {
      slug: 'test-recipe',
    });
    expect(bySlug.canonicalSlug).toBe('test-recipe');
  });

  test('covers shared-with-me list endpoint', async () => {
    const shared = await eciperay.recipes.listSharedWithMe({
      limit: 10,
      offset: 0,
    });
    expect(shared[0]?.title).toBe('Shared Pasta');
    expect(shared[0]?.id).toBe('shared-recipe-1');

    const response = await fetch(
      'http://localhost:8080/api/recipes/shared-with-me',
    );
    expect(response.ok).toBe(true);
    const unpaged = (await response.json()) as {title: string}[];
    expect(unpaged[0]?.title).toBe('Shared Pasta');
  });

  test('covers discovery feed endpoint paging', async () => {
    const paged = await eciperay.discovery.feed({limit: 1, offset: 0});
    expect(paged).toHaveLength(1);
    expect(paged[0]?.title).toBe('Shared Pasta');
    expect(paged[0]?.id).toBe('public-recipe-1');

    const beyond = await eciperay.discovery.feed({limit: 10, offset: 1});
    expect(beyond).toEqual([]);

    const response = await fetch('http://localhost:8080/api/discovery/feed');
    expect(response.ok).toBe(true);
    const unpaged = (await response.json()) as {title: string}[];
    expect(unpaged).toHaveLength(1);
    expect(unpaged[0]?.title).toBe('Shared Pasta');
  });

  test('covers recipe clone endpoint', async () => {
    const cloned = await eciperay.recipes.clone('recipe-uuid-1');
    expect(cloned.id).toBe('cloned-recipe-id');
    expect(cloned.clonedFromRecipeId).toBe('recipe-uuid-1');
    expect(cloned.visibility).toBe('private');
  });


  test('covers meals and nutrition goal endpoints', async () => {
    const meals = await eciperay.meals.list();
    expect(meals).toEqual([]);
    const meal = await eciperay.meals.get('meal-uuid-1');
    expect(meal.title).toBe('Sunday Dinner');
    const cookPlan = await eciperay.meals.cookPlan('meal-uuid-1');
    expect(cookPlan.steps[0]?.body).toBe('Mix dry ingredients');
    const plans = await eciperay.mealPlans.list();
    expect(plans).toEqual([]);
    const plan = await eciperay.mealPlans.get('plan-uuid-1');
    expect(plan.title).toBe('This week');
    const shoppingList = await eciperay.mealPlans.shoppingList('plan-uuid-1');
    expect(shoppingList[0]?.name).toBe('Flour');
    const goals = await eciperay.account.putNutritionGoals({
      caloriesMin: 1800,
      caloriesMax: 2200,
      proteinGMin: null,
      proteinGMax: null,
      carbsGMin: null,
      carbsGMax: null,
      fatGMin: null,
      fatGMax: null,
      satietyScoreMin: null,
      satietyScoreMax: null,
    });
    expect(goals.caloriesMin).toBe(1800);
    expect(goals.caloriesMax).toBe(2200);
  });

  test('covers personal access token endpoints', async () => {
    const tokens = await eciperay.account.listPersonalAccessTokens();
    expect(tokens).toEqual([]);
    const created =
      await eciperay.account.createPersonalAccessToken('Claude Desktop');
    expect(created.name).toBe('Claude Desktop');
    expect(created.token).toBe('ecp_testprefix_testsecret');
    const namelessResponse = await fetch(
      'http://localhost:8080/api/account/personal-access-tokens',
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({}),
      },
    );
    expect(namelessResponse.status).toBe(400);
    const blankResponse = await fetch(
      'http://localhost:8080/api/account/personal-access-tokens',
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({name: '   '}),
      },
    );
    expect(blankResponse.status).toBe(400);
    await eciperay.account.revokePersonalAccessToken('token-uuid-1');
  });

  test('covers entitlement and billing portal endpoints', async () => {
    const entitlement = await eciperay.account.getEntitlement();
    expect(entitlement.plan).toBe('free');
    expect(entitlement.status).toBeNull();
    const refreshed = await eciperay.account.refreshEntitlement();
    expect(refreshed.plan).toBe('free');
    const portal = await eciperay.billing.createPortalLink();
    expect(portal.url).toBe('https://portal.example/session');
  });

  test('covers cook log deletion, tag patch misses, and account sharing endpoints', async () => {
    await eciperay.cookLogs.remove(
      'recipe-uuid-1',
      'version-uuid-1',
      'cook-log-1',
    );

    // Tag PATCH 404s both for an unknown tag and for a preset tag
    // (tag-1's userId is null, so it is not caller-owned).
    for (const id of ['tag-unknown', 'tag-1']) {
      const response = await fetch(`http://localhost:8080/api/tags/${id}`, {
        method: 'PATCH',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({name: 'Renamed'}),
      });
      expect(response.status).toBe(404);
    }

    const authorDisplay = await eciperay.account.putAuthorDisplay({
      displayName: 'Chef Alex',
      showOnPublicRecipes: false,
    });
    expect(authorDisplay.displayName).toBe('Chef Alex');

    await eciperay.discovery.undoShowLess('recipe-uuid-1');

    const grant = await eciperay.account.createFamilySharing(
      'family@example.com',
    );
    expect(grant.recipientEmail).toBe('family@example.com');
    const blankGrant = await fetch(
      'http://localhost:8080/api/account/family-sharing',
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: '   '}),
      },
    );
    expect(blankGrant.status).toBe(400);
    await eciperay.account.deleteFamilySharing('recipient-uuid-1');
  });

  test('covers ratings and comments endpoints', async () => {
    const comment = await eciperay.recipes.createComment('recipe-uuid-1', {
      body: 'Nice!',
    });
    expect(comment.body).toBe('Nice!');
    const comments = await eciperay.recipes.listComments('recipe-uuid-1');
    expect(comments).toEqual([]);
    const publicComments = await eciperay.recipes.listPublicComments(
      'recipe-uuid-1',
      {shareToken: 'tok'},
    );
    expect(publicComments).toEqual([]);
    const rated = await eciperay.recipes.putRating('recipe-uuid-1', {stars: 4});
    expect(rated.viewerRating).toBe(4);
    const cleared = await eciperay.recipes.deleteRating('recipe-uuid-1');
    expect(cleared.viewerRating).toBeNull();

    const commentsViaSlug = await fetch(
      'http://localhost:8080/api/public/recipes/recipe-uuid-1/comments',
    );
    expect(commentsViaSlug.ok).toBe(true);
    expect(await commentsViaSlug.json()).toEqual([]);
  });
});
