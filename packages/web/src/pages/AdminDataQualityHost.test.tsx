import {screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';

import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {AdminDataQualityHost} from './AdminDataQualityHost.js';

const API = 'http://localhost:8080';

const queueItem = {
  recipeId: 'recipe-1',
  versionId: 'version-1',
  title: 'Soup One',
  ownerId: 'user-2',
  ownerEmail: 'owner@example.com',
  visibility: 'private',
  imageUrl: null,
  provenance: null,
  warnings: [{kind: 'unmentioned-ingredient', ingredientName: 'Salt'}],
  issues: ['no-image', 'never-linked', 'unmentioned-ingredient'],
  canReword: true,
  canMakePublic: false,
};

const provenancedItem = {
  recipeId: 'recipe-2',
  versionId: 'version-2',
  title: 'Salad Two',
  ownerId: 'user-3',
  ownerEmail: 'other@example.com',
  visibility: 'private',
  imageUrl: 'https://example.com/salad.jpg',
  provenance: {source: 'original', detail: null},
  warnings: [],
  issues: ['no-image'],
  canReword: true,
  canMakePublic: true,
};

const mockQueue = (onFetch?: () => void) => {
  server.use(
    http.get(`${API}/api/admin/data-quality`, () => {
      onFetch?.();
      return HttpResponse.json({items: [queueItem, provenancedItem]});
    }),
  );
};

const mockAction = (
  path: string,
  onCall?: (body: unknown) => void,
  response?: Record<string, unknown>,
) => {
  server.use(
    http.post(`${API}/api/admin/data-quality/${path}`, async ({request}) => {
      const text = await request.text();
      onCall?.(text ? (JSON.parse(text) as unknown) : undefined);
      return HttpResponse.json(
        response ?? {recipeId: 'recipe-1', outcome: 'done'},
      );
    }),
  );
};

describe('AdminDataQualityHost (#842)', () => {
  test('renders rows from the aggregate endpoint with the admin nav', async () => {
    mockQueue();
    await renderWithProviders(<AdminDataQualityHost />);
    // A row renders once per issue-kind section it belongs to, so
    // Soup One (three issues) appears under three headings.
    expect((await screen.findAllByText('Soup One')).length).toBeGreaterThan(0);
    expect(screen.getByText('Salad Two')).toBeInTheDocument();
    // The admin section nav links both sections, with Data Quality
    // marked as the current page.
    expect(screen.getByRole('link', {name: 'Tags'})).toHaveAttribute(
      'href',
      '/tags',
    );
    expect(screen.getByRole('link', {name: 'Data Quality'})).toHaveAttribute(
      'aria-current',
      'page',
    );
    // The editorial warning deep-links into the version editor.
    const warningLink = screen
      .getAllByRole('link')
      .find(link =>
        link
          .getAttribute('href')
          ?.includes('/recipes/recipe-1/versions/version-1/edit'),
      );
    expect(warningLink).toBeDefined();
  });

  test('generate image patches the cached queue without refetching (#960)', async () => {
    let fetchCount = 0;
    mockQueue(() => {
      fetchCount += 1;
    });
    let generateImageCalls = 0;
    mockAction(
      'recipe-1/generate-image',
      () => {
        generateImageCalls += 1;
      },
      {recipeId: 'recipe-1', outcome: 'attached'},
    );
    await renderWithProviders(<AdminDataQualityHost />);
    // Soup One renders once per issue section: no-image,
    // never-linked, unmentioned-ingredient.
    expect((await screen.findAllByText('Soup One')).length).toBe(3);
    const generateButtons = await screen.findAllByRole('button', {
      name: 'Generate image for Soup One',
    });
    await userEvent.click(generateButtons[0]!);
    await waitFor(() => {
      expect(generateImageCalls).toBe(1);
    });
    // The no-image section drops the row in place; the other
    // sections keep it, and the queue is never refetched.
    await waitFor(() => {
      expect(screen.getAllByText('Soup One').length).toBe(2);
    });
    expect(fetchCount).toBe(1);
  });

  test('generate image removes a row whose only issue it settles (#960)', async () => {
    let fetchCount = 0;
    server.use(
      http.get(`${API}/api/admin/data-quality`, () => {
        fetchCount += 1;
        return HttpResponse.json({
          items: [{...provenancedItem, issues: ['no-image']}],
        });
      }),
    );
    mockAction(
      'recipe-2/generate-image',
      undefined,
      {recipeId: 'recipe-2', outcome: 'attached'},
    );
    await renderWithProviders(<AdminDataQualityHost />);
    expect(await screen.findByText('Salad Two')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {name: 'Generate image for Salad Two'}),
    );
    await waitFor(() => {
      expect(screen.queryByText('Salad Two')).not.toBeInTheDocument();
    });
    expect(fetchCount).toBe(1);
  });

  test('run linking patches out never-linked without refetching (#960)', async () => {
    let fetchCount = 0;
    mockQueue(() => {
      fetchCount += 1;
    });
    mockAction(
      'recipe-1/link-ingredients',
      undefined,
      {recipeId: 'recipe-1', outcome: 'linked'},
    );
    await renderWithProviders(<AdminDataQualityHost />);
    expect((await screen.findAllByText('Soup One')).length).toBe(3);
    const linkButtons = await screen.findAllByRole('button', {
      name: 'Run linking for Soup One',
    });
    await userEvent.click(linkButtons[0]!);
    await waitFor(() => {
      expect(screen.getAllByText('Soup One').length).toBe(2);
    });
    expect(fetchCount).toBe(1);
  });

  test('run linking shows the matcher-only fallback notice (#1077)', async () => {
    mockQueue();
    mockAction(
      'recipe-1/link-ingredients',
      undefined,
      {
        recipeId: 'recipe-1',
        outcome: 'linked-matcher-only',
        notice:
          'AI linking was unavailable, so this proposal uses text matching only. Links from collective or pronoun references may be missing.',
      },
    );
    await renderWithProviders(<AdminDataQualityHost />);
    const linkButtons = await screen.findAllByRole('button', {
      name: 'Run linking for Soup One',
    });
    await userEvent.click(linkButtons[0]!);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'AI linking was unavailable, so this proposal uses text matching only.',
    );
  });

  test('run linking shows the collective references it resolved (#1081 tranche 2b)', async () => {
    mockQueue();
    mockAction(
      'recipe-1/link-ingredients',
      undefined,
      {
        recipeId: 'recipe-1',
        outcome: 'linked',
        resolvedCollectives: [
          {term: 'vegetables', stepNumber: 2, ingredientNames: ['Carrots', 'Onions']},
        ],
      },
    );
    await renderWithProviders(<AdminDataQualityHost />);
    const linkButtons = await screen.findAllByRole('button', {
      name: 'Run linking for Soup One',
    });
    await userEvent.click(linkButtons[0]!);
    expect(
      await screen.findByText('Step 2: "vegetables" → Carrots, Onions'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Soup One: the linking pass resolved/),
    ).toBeInTheDocument();
  });

  test('run linking lists the step texts it reworded (#1081 final tranche)', async () => {
    mockQueue();
    mockAction(
      'recipe-1/link-ingredients',
      undefined,
      {
        recipeId: 'recipe-1',
        outcome: 'linked',
        resolvedCollectives: [
          {term: 'vegetables', stepNumber: 2, ingredientNames: ['Carrots', 'Onions']},
        ],
        rewordedSteps: [
          {stepNumber: 2, text: 'Add the carrots and onions to the pot.'},
        ],
      },
    );
    await renderWithProviders(<AdminDataQualityHost />);
    const linkButtons = await screen.findAllByRole('button', {
      name: 'Run linking for Soup One',
    });
    await userEvent.click(linkButtons[0]!);
    expect(
      await screen.findByText('Step 2: "vegetables" → Carrots, Onions'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/These step texts were reworded/),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Step 2: Add the carrots and onions to the pot.'),
    ).toBeInTheDocument();
  });

  test('run linking falls back to a generic title when the run settles the row out of the queue (#1081 tranche 2b)', async () => {
    server.use(
      http.get(`${API}/api/admin/data-quality`, () =>
        HttpResponse.json({
          items: [{...queueItem, warnings: [], issues: ['never-linked']}],
        }),
      ),
    );
    mockAction(
      'recipe-1/link-ingredients',
      undefined,
      {
        recipeId: 'recipe-1',
        outcome: 'linked',
        resolvedCollectives: [
          {term: 'vegetables', stepNumber: 2, ingredientNames: ['Carrots', 'Onions']},
        ],
      },
    );
    await renderWithProviders(<AdminDataQualityHost />);
    const linkButtons = await screen.findAllByRole('button', {
      name: 'Run linking for Soup One',
    });
    await userEvent.click(linkButtons[0]!);
    // Settling never-linked — the row's only issue — patches the
    // row out of the queue, so the resolutions section can no
    // longer name it and falls back to the generic title.
    expect(
      await screen.findByText(/Recipe: the linking pass resolved/),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Step 2: "vegetables" → Carrots, Onions'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Soup One')).not.toBeInTheDocument();
  });

  test('set provenance enables make public in place without refetching (#960)', async () => {
    let fetchCount = 0;
    mockQueue(() => {
      fetchCount += 1;
    });
    mockAction('recipe-1/provenance');
    await renderWithProviders(<AdminDataQualityHost />);
    const setButtons = await screen.findAllByRole('button', {
      name: 'Set provenance for Soup One',
    });
    await userEvent.click(setButtons[0]!);
    const saveButtons = await screen.findAllByRole('button', {
      name: 'Save provenance for Soup One',
    });
    await userEvent.click(saveButtons[0]!);
    // The cached row gains the provenance, so the "Set provenance
    // first" gate note (rendered while provenance is null) goes
    // away and Make public stays offered — with no queue refetch.
    await waitFor(() => {
      expect(
        screen.queryByText(/Set provenance first/),
      ).not.toBeInTheDocument();
    });
    expect(
      screen.getAllByRole('button', {name: 'Make Soup One public'}).length,
    ).toBeGreaterThan(0);
    expect(fetchCount).toBe(1);
  });

  test('reword moves the row to the new version without refetching (#960)', async () => {
    let fetchCount = 0;
    mockQueue(() => {
      fetchCount += 1;
    });
    mockAction('recipe-1/reword', undefined, {
      recipeId: 'recipe-1',
      outcome: 'reworded',
      versionId: 'version-9',
    });
    await renderWithProviders(<AdminDataQualityHost />);
    const rewordButtons = await screen.findAllByRole('button', {
      name: 'Reword Soup One',
    });
    await userEvent.click(rewordButtons[0]!);
    // The warning's editor deep link now targets the reworded
    // version; the row's issues are unchanged and nothing refetched.
    await waitFor(() => {
      const warningLink = screen
        .getAllByRole('link')
        .find(link =>
          link
            .getAttribute('href')
            ?.includes('/recipes/recipe-1/versions/version-9/edit'),
        );
      expect(warningLink).toBeDefined();
    });
    expect(screen.getAllByText('Soup One').length).toBe(3);
    expect(fetchCount).toBe(1);
  });

  test('make public flips visibility in place without refetching (#960)', async () => {
    let fetchCount = 0;
    mockQueue(() => {
      fetchCount += 1;
    });
    mockAction('recipe-2/make-public', undefined, {
      recipeId: 'recipe-2',
      outcome: 'made-public',
    });
    await renderWithProviders(<AdminDataQualityHost />);
    expect(
      await screen.findByRole('button', {name: 'Reword Salad Two'}),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {name: 'Make Salad Two public'}),
    );
    // A public recipe offers neither Reword (private only) nor
    // Make public; the row itself stays — it still has its
    // no-image issue.
    await waitFor(() => {
      expect(
        screen.queryByRole('button', {name: 'Reword Salad Two'}),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', {name: 'Make Salad Two public'}),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByText('Salad Two')).toBeInTheDocument();
    expect(fetchCount).toBe(1);
  });

  test('a failed action patches nothing and does not refetch (#960)', async () => {
    let fetchCount = 0;
    mockQueue(() => {
      fetchCount += 1;
    });
    server.use(
      http.post(`${API}/api/admin/data-quality/recipe-1/generate-image`, () =>
        HttpResponse.json({message: 'boom'}, {status: 500}),
      ),
    );
    await renderWithProviders(<AdminDataQualityHost />);
    expect((await screen.findAllByText('Soup One')).length).toBe(3);
    const generateButtons = await screen.findAllByRole('button', {
      name: 'Generate image for Soup One',
    });
    await userEvent.click(generateButtons[0]!);
    // @spudly/ui 17.2.0 renders a failed operation as a Toast
    // (role="status") naming the operation — there is no
    // page-level role="alert" any more (DS page docs, #374 pattern).
    expect(await screen.findByRole('status')).toHaveTextContent(
      "Couldn't generate the image. Please try again.",
    );
    // Success-only patching: the row keeps all three issue
    // sections and the queue is not refetched.
    expect(screen.getAllByText('Soup One').length).toBe(3);
    expect(fetchCount).toBe(1);
  });

  test('run linking, reword, and make public call their endpoints', async () => {
    mockQueue();
    const calls: string[] = [];
    mockAction('recipe-1/link-ingredients', () => {
      calls.push('link');
    });
    mockAction('recipe-2/reword', () => {
      calls.push('reword');
    });
    mockAction('recipe-2/make-public', () => {
      calls.push('public');
    });
    await renderWithProviders(<AdminDataQualityHost />);
    const linkButtons = await screen.findAllByRole('button', {
      name: 'Run linking for Soup One',
    });
    await userEvent.click(linkButtons[0]!);
    await userEvent.click(
      screen.getByRole('button', {name: 'Reword Salad Two'}),
    );
    await userEvent.click(
      screen.getByRole('button', {name: 'Make Salad Two public'}),
    );
    await waitFor(() => {
      expect(calls).toEqual(['link', 'reword', 'public']);
    });
  });

  test('saving provenance posts the editor value to its endpoint', async () => {
    mockQueue();
    let provenanceBody: unknown;
    mockAction('recipe-1/provenance', body => {
      provenanceBody = body;
    });
    await renderWithProviders(<AdminDataQualityHost />);
    const setButtons = await screen.findAllByRole('button', {
      name: 'Set provenance for Soup One',
    });
    await userEvent.click(setButtons[0]!);
    const saveButtons = await screen.findAllByRole('button', {
      name: 'Save provenance for Soup One',
    });
    await userEvent.click(saveButtons[0]!);
    await waitFor(() => {
      expect(provenanceBody).toEqual({source: 'unknown', detail: null});
    });
  });

  test('a failed queue fetch shows the error view, and Try again recovers (#1229)', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let fetches = 0;
    server.use(
      http.get(`${API}/api/admin/data-quality`, () => {
        fetches += 1;
        if (fetches === 1) {
          return HttpResponse.json({message: 'boom'}, {status: 500});
        }
        return HttpResponse.json({items: []});
      }),
    );
    await renderWithProviders(<AdminDataQualityHost />);
    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByText('Try again'));
    // The retry resets the failed query and remounts the section:
    // the error view leaves and the queue's empty state renders.
    await waitFor(() => {
      expect(screen.queryByText('Something went wrong')).toBeNull();
    });
    expect(
      await screen.findByText('No recipes need attention.'),
    ).toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('a failed action surfaces the page error toast', async () => {
    mockQueue();
    server.use(
      http.post(`${API}/api/admin/data-quality/recipe-1/link-ingredients`, () =>
        HttpResponse.json({message: 'boom'}, {status: 500}),
      ),
    );
    await renderWithProviders(<AdminDataQualityHost />);
    const linkButtons = await screen.findAllByRole('button', {
      name: 'Run linking for Soup One',
    });
    await userEvent.click(linkButtons[0]!);
    expect(await screen.findByRole('status')).toHaveTextContent(
      "Couldn't run the linking pass. Please try again.",
    );
  });

  test('the missing-images section uses the singular copy for one imageless recipe (#903)', async () => {
    server.use(
      http.get(`${API}/api/admin/data-quality`, () =>
        HttpResponse.json({items: [provenancedItem]}),
      ),
    );
    await renderWithProviders(<AdminDataQualityHost />);
    expect(
      await screen.findByText('1 recipe in the queue has no image.'),
    ).toBeInTheDocument();
  });

  test('backfill all posts to the backfill endpoint and lists per-recipe results (#903)', async () => {
    mockQueue();
    let backfillCalls = 0;
    server.use(
      http.post(`${API}/api/admin/data-quality/generate-images`, () => {
        backfillCalls += 1;
        return HttpResponse.json({
          results: [
            {recipeId: 'recipe-1', title: 'Soup One', outcome: 'attached'},
            {recipeId: 'recipe-2', title: 'Salad Two', outcome: 'failed'},
          ],
        });
      }),
    );
    await renderWithProviders(<AdminDataQualityHost />);
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Backfill all missing images',
      }),
    );
    await waitFor(() => {
      expect(backfillCalls).toBe(1);
    });
    expect(
      await screen.findByText('Soup One: image generated'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Salad Two: not generated (failed) — still in the queue'),
    ).toBeInTheDocument();
  });

  test('a failed backfill all surfaces an alert and no results (#903)', async () => {
    mockQueue();
    server.use(
      http.post(`${API}/api/admin/data-quality/generate-images`, () =>
        HttpResponse.json({message: 'boom'}, {status: 500}),
      ),
    );
    await renderWithProviders(<AdminDataQualityHost />);
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Backfill all missing images',
      }),
    );
    expect(
      await screen.findByText(/Backfill all failed/),
    ).toBeInTheDocument();
  });

  test('a failed generate image surfaces the page error toast (#903)', async () => {
    mockQueue();
    server.use(
      http.post(`${API}/api/admin/data-quality/recipe-1/generate-image`, () =>
        HttpResponse.json(
          {
            error:
              'Image generation failed for this recipe; it stays in the queue',
            outcome: 'failed',
          },
          {status: 502},
        ),
      ),
    );
    await renderWithProviders(<AdminDataQualityHost />);
    const generateButtons = await screen.findAllByRole('button', {
      name: 'Generate image for Soup One',
    });
    await userEvent.click(generateButtons[0]!);
    expect(await screen.findByRole('status')).toHaveTextContent(
      "Couldn't generate the image. Please try again.",
    );
  });

  test('confirming a nutrition match posts the candidate and drops the match (#1051)', async () => {
    const nutritionMatch = {
      nutritionId: 'nutrition-1',
      ingredientName: 'hazelnut spread',
      usageCount: 3,
      candidates: [
        {
          candidateId: 'candidate-1',
          provenance: 'usda_fdc',
          sourceRef: '172000',
          sourceDataset: 'sr_legacy',
          sourceBrand: null,
          matchedName: 'Hazelnut spread, ready-to-eat',
          score: 0.55,
          caloriesKcal: 541,
          proteinG: 6,
          carbsG: 58,
          fiberG: 3,
          fatG: 31,
          sodiumMg: 40,
        },
      ],
    };
    server.use(
      http.get(`${API}/api/admin/data-quality`, () =>
        HttpResponse.json({
          items: [queueItem],
          nutritionMatches: [nutritionMatch],
        }),
      ),
    );
    let confirmBody: unknown;
    mockAction('nutrition-matches/nutrition-1/confirm', body => {
      confirmBody = body;
    });
    await renderWithProviders(<AdminDataQualityHost />);
    const confirmButton = await screen.findByRole('button', {
      name: 'Confirm match Hazelnut spread, ready-to-eat for hazelnut spread',
    });
    await userEvent.click(confirmButton);
    await waitFor(() => {
      expect(confirmBody).toEqual({candidateId: 'candidate-1'});
    });
    await waitFor(() => {
      expect(
        screen.queryByText('Nutrition matches to confirm'),
      ).not.toBeInTheDocument();
    });
  });

  test('keeping the AI estimate posts the reject and drops the match (#1051)', async () => {
    const nutritionMatch = {
      nutritionId: 'nutrition-2',
      ingredientName: 'tahini',
      usageCount: 1,
      candidates: [
        {
          candidateId: 'candidate-2',
          provenance: 'open_food_facts',
          sourceRef: '0048151626516',
          sourceDataset: null,
          sourceBrand: 'Seed Co',
          matchedName: 'Tahini paste',
          score: 0.5,
          caloriesKcal: 595,
          proteinG: 17,
          carbsG: 21,
          fiberG: 9,
          fatG: 54,
          sodiumMg: 35,
        },
      ],
    };
    server.use(
      http.get(`${API}/api/admin/data-quality`, () =>
        HttpResponse.json({
          items: [queueItem],
          nutritionMatches: [nutritionMatch],
        }),
      ),
    );
    let rejectCalls = 0;
    mockAction('nutrition-matches/nutrition-2/reject', () => {
      rejectCalls += 1;
    });
    await renderWithProviders(<AdminDataQualityHost />);
    const keepButton = await screen.findByRole('button', {
      name: 'Keep AI estimate for tahini',
    });
    await userEvent.click(keepButton);
    await waitFor(() => {
      expect(rejectCalls).toBe(1);
    });
    await waitFor(() => {
      expect(
        screen.queryByText('Nutrition matches to confirm'),
      ).not.toBeInTheDocument();
    });
  });

  test('an empty queue renders the DS empty state', async () => {
    server.use(
      http.get(`${API}/api/admin/data-quality`, () =>
        HttpResponse.json({items: []}),
      ),
    );
    await renderWithProviders(<AdminDataQualityHost />);
    await waitFor(() => {
      expect(screen.queryByText('Soup One')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('link', {name: 'Tags'})).toBeInTheDocument();
  });
});
