import {screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';

import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {AdminDataQualityPage} from './AdminDataQualityPage.js';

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

const mockAction = (path: string, onCall?: (body: unknown) => void) => {
  server.use(
    http.post(`${API}/api/admin/data-quality/${path}`, async ({request}) => {
      const text = await request.text();
      onCall?.(text ? (JSON.parse(text) as unknown) : undefined);
      return HttpResponse.json({recipeId: 'recipe-1', outcome: 'done'});
    }),
  );
};

describe('AdminDataQualityPage (#842)', () => {
  test('renders rows from the aggregate endpoint with the admin nav', async () => {
    mockQueue();
    await renderWithProviders(<AdminDataQualityPage />);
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

  test('generate image calls its endpoint and refetches the queue', async () => {
    let fetchCount = 0;
    mockQueue(() => {
      fetchCount += 1;
    });
    let generateImageCalls = 0;
    mockAction('recipe-1/generate-image', () => {
      generateImageCalls += 1;
    });
    await renderWithProviders(<AdminDataQualityPage />);
    const generateButtons = await screen.findAllByRole('button', {
      name: 'Generate image for Soup One',
    });
    await userEvent.click(generateButtons[0]!);
    await waitFor(() => {
      expect(generateImageCalls).toBe(1);
    });
    await waitFor(() => {
      expect(fetchCount).toBeGreaterThanOrEqual(2);
    });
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
    await renderWithProviders(<AdminDataQualityPage />);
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
    await renderWithProviders(<AdminDataQualityPage />);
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

  test('a failed action surfaces the page error alert', async () => {
    mockQueue();
    server.use(
      http.post(`${API}/api/admin/data-quality/recipe-1/link-ingredients`, () =>
        HttpResponse.json({message: 'boom'}, {status: 500}),
      ),
    );
    await renderWithProviders(<AdminDataQualityPage />);
    const linkButtons = await screen.findAllByRole('button', {
      name: 'Run linking for Soup One',
    });
    await userEvent.click(linkButtons[0]!);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  test('the missing-images section uses the singular copy for one imageless recipe (#903)', async () => {
    server.use(
      http.get(`${API}/api/admin/data-quality`, () =>
        HttpResponse.json({items: [provenancedItem]}),
      ),
    );
    await renderWithProviders(<AdminDataQualityPage />);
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
    await renderWithProviders(<AdminDataQualityPage />);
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
    await renderWithProviders(<AdminDataQualityPage />);
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Backfill all missing images',
      }),
    );
    expect(
      await screen.findByText(/Backfill all failed/),
    ).toBeInTheDocument();
  });

  test('a failed generate image surfaces the page error alert (#903)', async () => {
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
    await renderWithProviders(<AdminDataQualityPage />);
    const generateButtons = await screen.findAllByRole('button', {
      name: 'Generate image for Soup One',
    });
    await userEvent.click(generateButtons[0]!);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  test('an empty queue renders the DS empty state', async () => {
    server.use(
      http.get(`${API}/api/admin/data-quality`, () =>
        HttpResponse.json({items: []}),
      ),
    );
    await renderWithProviders(<AdminDataQualityPage />);
    await waitFor(() => {
      expect(screen.queryByText('Soup One')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('link', {name: 'Tags'})).toBeInTheDocument();
  });
});
