import {screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Route, Routes, useLocation} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {eciperay} from '../lib/api.js';
import {renderWithProviders} from '../test/testUtils.js';

import {ImportReviewPage} from './ImportReviewPage.js';

const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const {mockAcceptImport, mockPatchProvenance, mockStartImportEdits} =
  vi.hoisted(() => ({
    mockAcceptImport: vi.fn(),
    mockPatchProvenance: vi.fn(),
    mockStartImportEdits: vi.fn(),
  }));

vi.mock('../lib/api.js', () => ({
  eciperay: {
    recipes: {
      get: vi.fn(async () => ({
        id: 'recipe-uuid-1',
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
        versionNumber: 1,
        title: 'Imported Pasta',
        description: 'Tasty',
        servings: 4,
        prepTimeMin: 10,
        cookTimeMin: 20,
        totalTimeMin: null,
        ingredients: [
          {
            id: 'i1',
            sortOrder: 0,
            name: 'pasta',
            quantity: 400,
            unit: 'g',
            notes: null,
            isOptional: false,
          },
        ],
        instructions: [{id: 's1', stepNumber: 1, body: 'Cook pasta'}],
        tags: [],
        tagIds: [],
        imageUrl: null,
        sourceUrl: 'https://example.com/imported-pasta',
        provenance: {
          source: 'import_url',
          detail: 'https://example.com/imported-pasta',
        },
        createdVia: 'url',
        isContentLocked: true,
      })),
      acceptImport: mockAcceptImport,
      patchProvenance: mockPatchProvenance,
    },
    versions: {startImportEdits: mockStartImportEdits},
  },
}));

describe('ImportReviewPage', () => {
  beforeEach(() => {
    mockAcceptImport.mockReset();
    mockPatchProvenance.mockReset();
    mockPatchProvenance.mockResolvedValue({id: 'recipe-uuid-1'});
    mockStartImportEdits.mockReset();
    mockAcceptImport.mockResolvedValue({id: 'recipe-uuid-1'});
    mockStartImportEdits.mockResolvedValue({
      id: 'version-draft-2',
      versionNumber: 2,
    });
  });

  test('accepts import and navigates to recipe detail', async () => {
    // The accept response carries the stored slug: navigation must use
    // it, so assert the exact destination pathname — both destination
    // routes render 'Saved', which alone would also pass for bare-ID
    // navigation.
    mockAcceptImport.mockResolvedValue({
      id: 'recipe-uuid-1',
      slug: 'imported-pasta',
    });
    await renderWithProviders(
      <>
        <Routes>
          <Route
            path="/import/review/:recipeId"
            element={<ImportReviewPage />}
          />
          <Route
            path="/recipes/:recipeId"
            element={<div>Saved</div>}
          />
          <Route
            path="/recipes/:recipeId/:slug"
            element={<div>Saved</div>}
          />
        </Routes>
        <LocationProbe />
      </>,
      {route: '/import/review/recipe-uuid-1'},
    );
    await waitFor(() => {
      expect(screen.getByText('Review Import')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Looks good'}));
    await waitFor(() => {
      expect(mockAcceptImport).toHaveBeenCalledWith('recipe-uuid-1');
    });
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/recipes/recipe-uuid-1/imported-pasta',
    );
  });

  test('does not re-save provenance that matches the stored record', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/import/review/:recipeId"
          element={<ImportReviewPage />}
        />
      </Routes>,
      {route: '/import/review/recipe-uuid-1'},
    );
    await waitFor(() => {
      expect(screen.getByText('Imported Pasta')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Looks good'}));
    await waitFor(() => {
      expect(mockAcceptImport).toHaveBeenCalledWith('recipe-uuid-1');
    });
    expect(mockPatchProvenance).not.toHaveBeenCalled();
  });

  test('blocks accept until a cookbook provenance value is entered', async () => {
    const {eciperay} = await import('../lib/api.js');
    vi.mocked(eciperay.recipes.get).mockResolvedValueOnce({
      id: 'recipe-uuid-1',
      recipeId: 'recipe-uuid-1',
      versionId: 'version-uuid-1',
      versionNumber: 1,
      title: 'Imported Pasta',
      description: 'Tasty',
      servings: 4,
      prepTimeMin: 10,
      cookTimeMin: 20,
      totalTimeMin: null,
      ingredients: [],
      instructions: [],
      tags: [],
      tagIds: [],
      imageUrl: null,
      sourceUrl: null,
      provenance: {source: 'import_cookbook_photo', detail: null},
      createdVia: 'image',
      isContentLocked: true,
    } as never);
    await renderWithProviders(
      <Routes>
        <Route
          path="/import/review/:recipeId"
          element={<ImportReviewPage />}
        />
      </Routes>,
      {route: '/import/review/recipe-uuid-1'},
    );
    await waitFor(() => {
      expect(screen.getByText('Imported Pasta')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Looks good'}));
    expect(
      await screen.findByText(
        'Enter the cookbook this recipe came from before saving.',
      ),
    ).toBeInTheDocument();
    expect(mockAcceptImport).not.toHaveBeenCalled();
    expect(mockPatchProvenance).not.toHaveBeenCalled();
  });

  test('shows error when accept fails', async () => {
    mockAcceptImport.mockRejectedValue(new Error('Accept failed'));
    await renderWithProviders(
      <Routes>
        <Route
          path="/import/review/:recipeId"
          element={<ImportReviewPage />}
        />
      </Routes>,
      {route: '/import/review/recipe-uuid-1'},
    );
    await waitFor(() => {
      expect(screen.getByText('Imported Pasta')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Looks good'}));
    expect(await screen.findByText('Accept failed')).toBeInTheDocument();
  });

  test('shows error when start edits fails', async () => {
    mockStartImportEdits.mockRejectedValue(new Error('Draft failed'));
    await renderWithProviders(
      <Routes>
        <Route
          path="/import/review/:recipeId"
          element={<ImportReviewPage />}
        />
      </Routes>,
      {route: '/import/review/recipe-uuid-1'},
    );
    await waitFor(() => {
      expect(screen.getByText('Imported Pasta')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Make edits'}));
    expect(await screen.findByText('Draft failed')).toBeInTheDocument();
  });

  test('renders hero image when recipe has imageUrl', async () => {
    const {eciperay} = await import('../lib/api.js');
    vi.mocked(eciperay.recipes.get).mockResolvedValueOnce({
      id: 'recipe-uuid-1',
      recipeId: 'recipe-uuid-1',
      versionId: 'version-uuid-1',
      versionNumber: 1,
      title: 'Imported Pasta',
      description: 'Tasty',
      servings: 4,
      prepTimeMin: 10,
      cookTimeMin: 20,
      totalTimeMin: null,
      ingredients: [
        {
          id: 'i1',
          sortOrder: 0,
          name: 'pasta',
          quantity: 400,
          unit: 'g',
          notes: null,
          isOptional: false,
        },
      ],
      instructions: [{id: 's1', stepNumber: 1, body: 'Cook pasta'}],
      tags: [],
      tagIds: [],
      imageUrl: 'https://example.com/pasta.jpg',
      sourceUrl: null,
      createdVia: 'url',
      isContentLocked: true,
    } as never);
    const {container} = await renderWithProviders(
      <Routes>
        <Route
          path="/import/review/:recipeId"
          element={<ImportReviewPage />}
        />
      </Routes>,
      {route: '/import/review/recipe-uuid-1'},
    );
    // The design system ImportReviewPage renders the hero image without an
    // accessible name (its contract has no imageAlt), so query the element.
    await waitFor(() => {
      expect(container.querySelector('img')).toHaveAttribute(
        'src',
        'https://example.com/pasta.jpg',
      );
    });
  });

  test('uses v1 label when version number is missing', async () => {
    const {eciperay} = await import('../lib/api.js');
    vi.mocked(eciperay.recipes.get).mockResolvedValueOnce({
      id: 'recipe-uuid-1',
      recipeId: 'recipe-uuid-1',
      versionId: 'version-uuid-1',
      title: 'Imported Pasta',
      description: 'Tasty',
      servings: 4,
      prepTimeMin: 10,
      cookTimeMin: 20,
      totalTimeMin: null,
      ingredients: [],
      instructions: [],
      tags: [],
      tagIds: [],
      imageUrl: null,
      sourceUrl: null,
      createdVia: 'url',
      isContentLocked: true,
    } as never);
    await renderWithProviders(
      <Routes>
        <Route
          path="/import/review/:recipeId"
          element={<ImportReviewPage />}
        />
      </Routes>,
      {route: '/import/review/recipe-uuid-1'},
    );
    expect(
      await screen.findByText(/imported recipe \(v1\)/i),
    ).toBeInTheDocument();
  });

  test('starts import edits and navigates to edit version', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/import/review/:recipeId"
          element={<ImportReviewPage />}
        />
        <Route
          path="/recipes/:recipeId/versions/:versionId/edit"
          element={<div>Editing draft</div>}
        />
      </Routes>,
      {route: '/import/review/recipe-uuid-1'},
    );
    await waitFor(() => {
      expect(screen.getByText('Imported Pasta')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Make edits'}));
    await waitFor(() => {
      expect(mockStartImportEdits).toHaveBeenCalledWith('recipe-uuid-1');
    });
    expect(await screen.findByText('Editing draft')).toBeInTheDocument();
  });

  test('accepts without a declaration when provenance is server-derived', async () => {
    const {eciperay} = await import('../lib/api.js');
    vi.mocked(eciperay.recipes.get).mockResolvedValueOnce({
      id: 'recipe-uuid-1',
      recipeId: 'recipe-uuid-1',
      versionId: 'version-uuid-1',
      versionNumber: 1,
      title: 'Imported Pasta',
      description: 'Tasty',
      servings: 4,
      prepTimeMin: 10,
      cookTimeMin: 20,
      totalTimeMin: null,
      ingredients: [],
      instructions: [],
      tags: [],
      tagIds: [],
      imageUrl: null,
      sourceUrl: null,
      provenance: {source: 'import_text', detail: 'Pasted recipe text'},
      createdVia: 'text',
      isContentLocked: true,
    } as never);
    await renderWithProviders(
      <Routes>
        <Route
          path="/import/review/:recipeId"
          element={<ImportReviewPage />}
        />
      </Routes>,
      {route: '/import/review/recipe-uuid-1'},
    );
    await waitFor(() => {
      expect(screen.getByText('Imported Pasta')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Looks good'}));
    await waitFor(() => {
      expect(mockAcceptImport).toHaveBeenCalledWith('recipe-uuid-1');
    });
    expect(mockPatchProvenance).not.toHaveBeenCalled();
  });

  test('blocks accept when provenance is missing entirely', async () => {
    const {eciperay} = await import('../lib/api.js');
    vi.mocked(eciperay.recipes.get).mockResolvedValueOnce({
      id: 'recipe-uuid-1',
      recipeId: 'recipe-uuid-1',
      versionId: 'version-uuid-1',
      versionNumber: 1,
      title: 'Imported Pasta',
      description: 'Tasty',
      servings: 4,
      prepTimeMin: 10,
      cookTimeMin: 20,
      totalTimeMin: null,
      ingredients: [],
      instructions: [],
      tags: [],
      tagIds: [],
      imageUrl: null,
      sourceUrl: null,
      createdVia: 'url',
      isContentLocked: true,
    } as never);
    await renderWithProviders(
      <Routes>
        <Route
          path="/import/review/:recipeId"
          element={<ImportReviewPage />}
        />
      </Routes>,
      {route: '/import/review/recipe-uuid-1'},
    );
    await waitFor(() => {
      expect(screen.getByText('Imported Pasta')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Looks good'}));
    expect(
      await screen.findByText(
        'Choose where this recipe came from before saving.',
      ),
    ).toBeInTheDocument();
    expect(mockAcceptImport).not.toHaveBeenCalled();
    expect(mockPatchProvenance).not.toHaveBeenCalled();
  });

  test('saves a changed provenance before accepting', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/import/review/:recipeId"
          element={<ImportReviewPage />}
        />
      </Routes>,
      {route: '/import/review/recipe-uuid-1'},
    );
    await waitFor(() => {
      expect(screen.getByText('Imported Pasta')).toBeInTheDocument();
    });
    // Since @spudly/ui 16.2 (DS #991) the web SelectField is a real
    // native <select>: select the Cookbook option by its value
    // instead of clicking a custom overlay option.
    await userEvent.selectOptions(screen.getByRole('combobox'), 'cookbook');
    const valueField = await screen.findByLabelText('Cookbook name');
    await userEvent.clear(valueField);
    await userEvent.type(valueField, 'Family Cookbook');
    await userEvent.click(screen.getByRole('button', {name: 'Looks good'}));
    await waitFor(() => {
      expect(mockPatchProvenance).toHaveBeenCalledWith('recipe-uuid-1', {
        source: 'import_cookbook_photo',
        detail: 'Family Cookbook',
      });
    });
    await waitFor(() => {
      expect(mockAcceptImport).toHaveBeenCalledWith('recipe-uuid-1');
    });
  });

  test('renders nothing when the route carries no recipe id (#1229 tranche 4)', async () => {
    const {container} = await renderWithProviders(
      <Routes>
        <Route path="/import/review" element={<ImportReviewPage />} />
      </Routes>,
      {route: '/import/review'},
    );
    // The providers render Tamagui theme spans into the container,
    // so assert the page itself contributed no text.
    expect(container.textContent).toBe('');
  });

  test('a failed recipe fetch shows the error view, and Try again recovers (#1229 tranche 4)', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.mocked(eciperay.recipes.get).mockRejectedValueOnce(
      new Error('Server error'),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/import/review/:recipeId"
          element={<ImportReviewPage />}
        />
      </Routes>,
      {route: '/import/review/recipe-uuid-1'},
    );
    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByText('Try again'));
    await waitFor(() => {
      expect(screen.getByText('Imported Pasta')).toBeInTheDocument();
    });
    consoleError.mockRestore();
  });
});
