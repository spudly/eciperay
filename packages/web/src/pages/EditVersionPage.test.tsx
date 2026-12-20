import {screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';

import {makeRecipeVersionDetail} from '../test/fixtures/recipe.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {EditVersionPage} from './EditVersionPage.js';

const renderEditVersion = (versionId = 'version-draft-1') =>
  renderWithProviders(
    <Routes>
      <Route
        path="/recipes/:recipeId/versions/:versionId/edit"
        element={<EditVersionPage />}
      />
      <Route
        path="/recipes/:recipeId"
        element={<div>Saved</div>}
      />
    </Routes>,
    {route: `/recipes/recipe-uuid-1/versions/${versionId}/edit`},
  );

// The design system form labels its title input "Title"; since
// @spudly/ui 1.15 the label is a real <label> tied to the input, so a
// standard label query finds the field (before the bump the label
// leaked into a raw accessibilitylabel attribute in jsdom).
const titleField = () => screen.getByLabelText('Title');

describe('EditVersionPage', () => {
  test('blocks editing non-draft versions', async () => {
    await renderEditVersion('version-uuid-1');
    expect(
      await screen.findByText('This version can no longer be edited.'),
    ).toBeInTheDocument();
    // The back control is a real link since the @spudly/ui 1.15
    // navigation rework (design-system#248): assert its destination
    // rather than a click-through navigation.
    expect(screen.getByRole('link', {name: 'Back to recipe'})).toHaveAttribute(
      'href',
      '/recipes/recipe-uuid-1',
    );
  });

  test('loads and saves draft versions', async () => {
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        () =>
          HttpResponse.json(
            makeRecipeVersionDetail({
              id: 'version-draft-1',
              derivedRole: 'draft',
              isEditable: true,
              versionNumber: 2,
              changeSummary: 'Manual tweak',
            }),
          ),
      ),
    );
    await renderEditVersion();
    await waitFor(() => {
      expect(screen.getByText('Edit Draft (v2)')).toBeInTheDocument();
      expect(screen.getByText('Manual tweak')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByText('Save Draft'));
    await waitFor(() => {
      expect(screen.getByText('Saved')).toBeInTheDocument();
    });
  });

  test('names the edit via the edit-name field and saves it as the change summary (#610)', async () => {
    let submittedBody: {changeSummary?: string | null} | undefined;
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        () =>
          HttpResponse.json(
            makeRecipeVersionDetail({
              id: 'version-draft-1',
              derivedRole: 'draft',
              isEditable: true,
              versionNumber: 2,
              changeSummary: 'Manual tweak',
            }),
          ),
      ),
      http.put(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        async ({request}) => {
          submittedBody = (await request.json()) as {
            changeSummary?: string | null;
          };
          return HttpResponse.json(
            makeRecipeVersionDetail({id: 'version-draft-1'}),
          );
        },
      ),
    );
    await renderEditVersion();
    const nameField = await screen.findByLabelText('Edit name (optional)');
    expect(nameField).toHaveValue('Manual tweak');
    expect(
      screen.getByText(
        'For version history only — this name is not part of the public recipe.',
      ),
    ).toBeInTheDocument();
    await userEvent.clear(nameField);
    await userEvent.type(nameField, 'Fixed seasoning');
    await userEvent.click(screen.getByText('Save Draft'));
    await waitFor(() => {
      expect(screen.getByText('Saved')).toBeInTheDocument();
    });
    expect(submittedBody?.changeSummary).toBe('Fixed seasoning');
  });

  test('renders draft editor without a change summary', async () => {
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        () =>
          HttpResponse.json(
            makeRecipeVersionDetail({
              id: 'version-draft-1',
              derivedRole: 'draft',
              isEditable: true,
              versionNumber: 2,
              changeSummary: null,
            }),
          ),
      ),
    );
    await renderEditVersion();
    await waitFor(() => {
      expect(screen.getByText('Edit Draft (v2)')).toBeInTheDocument();
    });
    expect(screen.queryByText('Manual tweak')).not.toBeInTheDocument();
  });

  test('shows import review banner for import review drafts', async () => {
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        ({params}) => {
          if (params['versionId'] === 'version-draft-1') {
            return HttpResponse.json(
              makeRecipeVersionDetail({
                id: 'version-draft-1',
                derivedFromVersionId: 'version-uuid-1',
                derivedRole: 'draft',
                isEditable: true,
                versionNumber: 2,
                createdVia: 'import_review',
              }),
            );
          }
          return HttpResponse.json(
            makeRecipeVersionDetail({id: 'version-uuid-1', versionNumber: 1}),
          );
        },
      ),
    );
    await renderEditVersion();
    expect(
      await screen.findByText(/Editing draft \(v2\) based on imported v1/),
    ).toBeInTheDocument();
  });

  test('loads parent version for diff UI when editing a derived draft', async () => {
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        ({params}) => {
          if (params['versionId'] === 'version-draft-1') {
            return HttpResponse.json(
              makeRecipeVersionDetail({
                id: 'version-draft-1',
                derivedFromVersionId: 'version-uuid-1',
                derivedRole: 'draft',
                isEditable: true,
                versionNumber: 2,
                title: 'Changed draft title',
              }),
            );
          }
          return HttpResponse.json(
            makeRecipeVersionDetail({
              id: 'version-uuid-1',
              title: 'Parent title',
            }),
          );
        },
      ),
    );
    await renderEditVersion();
    await waitFor(() => {
      expect(titleField()).toHaveValue('Changed draft title');
    });
    // The "Revert to:" action renders only after the parent-version
    // query resolves (a second request, after the draft query that
    // fills the Title field), so assert asynchronously — the previous
    // synchronous assertion raced that query and flaked under load.
    // The design system renders the action as a pressable view whose
    // role leaks as a raw attribute in jsdom, so match its text.
    expect(await screen.findByText(/Revert to:/)).toBeInTheDocument();
  });

  test('reverting to the parent version restores and saves its title', async () => {
    let submittedBody: {title?: string} | undefined;
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        ({params}) => {
          if (params['versionId'] === 'version-draft-1') {
            return HttpResponse.json(
              makeRecipeVersionDetail({
                id: 'version-draft-1',
                derivedFromVersionId: 'version-uuid-1',
                derivedRole: 'draft',
                isEditable: true,
                versionNumber: 2,
                title: 'Changed draft title',
              }),
            );
          }
          return HttpResponse.json(
            makeRecipeVersionDetail({
              id: 'version-uuid-1',
              title: 'Parent title',
            }),
          );
        },
      ),
      http.put(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        async ({request}) => {
          submittedBody = (await request.json()) as {title?: string};
          return HttpResponse.json(
            makeRecipeVersionDetail({id: 'version-draft-1'}),
          );
        },
      ),
    );
    await renderEditVersion();
    await waitFor(() => {
      expect(titleField()).toHaveValue('Changed draft title');
    });
    await userEvent.click(await screen.findByText(/Revert to:/));
    await waitFor(() => {
      expect(titleField()).toHaveValue('Parent title');
    });
    await userEvent.click(screen.getByText('Save Draft'));
    await waitFor(() => {
      expect(screen.getByText('Saved')).toBeInTheDocument();
    });
    expect(submittedBody?.title).toBe('Parent title');
  });

  test('renders nothing when the route carries no version id (#1229 tranche 9)', async () => {
    const {container} = await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/versions/edit"
          element={<EditVersionPage />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/versions/edit'},
    );
    // The providers render Tamagui theme spans into the container,
    // so assert the page itself contributed no text.
    expect(container.textContent).toBe('');
  });

  test('renders nothing when the route carries no recipe id (#1229 tranche 9)', async () => {
    const {container} = await renderWithProviders(
      <Routes>
        <Route path="/versions/:versionId/edit" element={<EditVersionPage />} />
      </Routes>,
      {route: '/versions/version-draft-1/edit'},
    );
    expect(container.textContent).toBe('');
  });

  test('a failed version fetch shows the error view, and Try again recovers (#1229 tranche 9)', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let fetches = 0;
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        () => {
          fetches += 1;
          if (fetches === 1) {
            return HttpResponse.json({error: 'Server error'}, {status: 500});
          }
          return HttpResponse.json(
            makeRecipeVersionDetail({
              id: 'version-draft-1',
              derivedRole: 'draft',
              isEditable: true,
              versionNumber: 2,
              changeSummary: 'Manual tweak',
            }),
          );
        },
      ),
    );
    await renderEditVersion();
    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByText('Try again'));
    await waitFor(() => {
      expect(screen.getByText('Edit Draft (v2)')).toBeInTheDocument();
    });
    expect(fetches).toBe(2);
    consoleError.mockRestore();
  });

  test('a failed parent-version fetch shows its own error view, and Try again recovers (#1229 tranche 9)', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let parentFetches = 0;
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        ({params}) => {
          if (params['versionId'] === 'version-draft-1') {
            return HttpResponse.json(
              makeRecipeVersionDetail({
                id: 'version-draft-1',
                derivedFromVersionId: 'version-uuid-1',
                derivedRole: 'draft',
                isEditable: true,
                versionNumber: 2,
                createdVia: 'import_review',
              }),
            );
          }
          parentFetches += 1;
          if (parentFetches === 1) {
            return HttpResponse.json({error: 'Server error'}, {status: 500});
          }
          return HttpResponse.json(
            makeRecipeVersionDetail({id: 'version-uuid-1', versionNumber: 1}),
          );
        },
      ),
    );
    await renderEditVersion();
    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByText('Try again'));
    expect(
      await screen.findByText(/Editing draft \(v2\) based on imported v1/),
    ).toBeInTheDocument();
    expect(parentFetches).toBe(2);
    consoleError.mockRestore();
  });

  test('edits, removes and saves version tips (#635)', async () => {
    let submittedBody: {tips?: string[]} | undefined;
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        () =>
          HttpResponse.json(
            makeRecipeVersionDetail({
              id: 'version-draft-1',
              derivedRole: 'draft',
              isEditable: true,
              versionNumber: 2,
              tips: ['First tip', 'Second tip'],
            }),
          ),
      ),
      http.put(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        async ({request}) => {
          submittedBody = (await request.json()) as {tips?: string[]};
          return HttpResponse.json(
            makeRecipeVersionDetail({id: 'version-draft-1'}),
          );
        },
      ),
    );
    await renderEditVersion();
    await waitFor(() => {
      expect(screen.getByLabelText('Tip 1')).toHaveValue('First tip');
      expect(screen.getByLabelText('Tip 2')).toHaveValue('Second tip');
    });
    // Reorder is drag-only in the DS tips editor (#1056): there are
    // no move buttons, only a drag handle per tip.
    expect(
      screen.getByRole('button', {name: 'Reorder tip 2'}),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', {name: 'Add tip'}));
    await userEvent.type(screen.getByLabelText('Tip 3'), 'Third tip');
    await userEvent.click(
      screen.getByRole('button', {name: 'Remove tip 1'}),
    );
    await userEvent.click(screen.getByText('Save Draft'));
    await waitFor(() => {
      expect(screen.getByText('Saved')).toBeInTheDocument();
    });
    expect(submittedBody?.tips).toEqual(['Second tip', 'Third tip']);
  });
});
