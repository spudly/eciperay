import {uploadRecipeImage} from '@eciperay/client';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Route, Routes, useLocation} from 'react-router-dom';

import {renderWithProviders} from '../test/testUtils.js';

import {ManualEntryPage} from './ManualEntryPage.js';

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {...actual, uploadRecipeImage: vi.fn()};
});

const mockUploadRecipeImage = vi.mocked(uploadRecipeImage);

const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

// The design system form labels its title input "Title"; since
// @spudly/ui 1.15 the label is a real <label> tied to the input, so a
// standard label query finds the field (before the bump the label
// leaked into a raw accessibilitylabel attribute in jsdom).
const titleField = () => screen.getByLabelText('Title');

describe('ManualEntryPage', () => {
  beforeEach(() => {
    mockUploadRecipeImage.mockReset();
    mockUploadRecipeImage.mockResolvedValue('https://cdn.example/recipe.png');
  });

  test('creates recipe', async () => {
    await renderWithProviders(
      <>
        <Routes>
          <Route
            path="/add/manual"
            element={<ManualEntryPage />}
          />
          <Route
            path="/recipes/:recipeId"
            element={<div>Recipe Created</div>}
          />
          <Route
            path="/recipes/:recipeId/:slug"
            element={<div>Recipe Created</div>}
          />
        </Routes>
        <LocationProbe />
      </>,
      {route: '/add/manual'},
    );
    await userEvent.type(titleField()!, 'New Recipe');
    await userEvent.type(screen.getAllByPlaceholderText('Name')[0]!, 'Flour');
    const textareas = screen.getAllByRole('textbox');
    await userEvent.type(textareas.at(-1)!, 'Mix ingredients');
    await userEvent.click(screen.getByText('Create Recipe'));
    await waitFor(() => {
      expect(screen.getByText('Recipe Created')).toBeInTheDocument();
    });
    // Assert the exact destination pathname: both destination routes
    // render 'Recipe Created', which alone would also pass for the old
    // bare-ID navigation; the slugged form uses the entered title.
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/recipes/new-recipe-id/new-recipe',
    );
    // These two tests drive the full DS RecipeFormPage through
    // userEvent typing; since the @spudly/ui 1.15 bump the form's
    // render cost pushes them past the 5s default when the suite
    // runs files in parallel on a loaded machine (they pass
    // standalone), so they carry an explicit timeout.
  }, 15_000);

  test('uploads a pending image after the recipe is created', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/add/manual"
          element={<ManualEntryPage />}
        />
        <Route
          path="/recipes/:recipeId"
          element={<div>Recipe Created</div>}
        />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<div>Recipe Created</div>}
        />
      </Routes>,
      {route: '/add/manual'},
    );
    await userEvent.type(titleField()!, 'New Recipe');
    await userEvent.type(screen.getAllByPlaceholderText('Name')[0]!, 'Flour');
    const textareas = screen.getAllByRole('textbox');
    await userEvent.type(textareas.at(-1)!, 'Mix ingredients');
    const file = new File(['pixels'], 'recipe.png', {type: 'image/png'});
    await userEvent.upload(
      document.querySelector('#recipe-image-upload') as HTMLElement,
      file,
    );
    // #406: the selected image is pending until used (or cropped).
    await userEvent.click(screen.getByRole('button', {name: 'Use image'}));
    await userEvent.click(screen.getByText('Create Recipe'));
    await waitFor(() => {
      expect(mockUploadRecipeImage).toHaveBeenCalledWith(
        expect.anything(),
        file,
        'user-1',
        'new-recipe-id',
      );
    });
    await waitFor(() => {
      expect(screen.getByText('Recipe Created')).toBeInTheDocument();
    });
  }, 15_000);

  test('stages an image pasted outside the drop zone as pending', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/add/manual"
          element={<ManualEntryPage />}
        />
        <Route
          path="/recipes/:recipeId"
          element={<div>Recipe Created</div>}
        />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<div>Recipe Created</div>}
        />
      </Routes>,
      {route: '/add/manual'},
    );
    await userEvent.type(titleField()!, 'New Recipe');
    await userEvent.type(screen.getAllByPlaceholderText('Name')[0]!, 'Flour');
    const textareas = screen.getAllByRole('textbox');
    await userEvent.type(textareas.at(-1)!, 'Mix ingredients');
    const file = new File(['pixels'], 'pasted.png', {type: 'image/png'});
    // Paste on the page outside the image field: the host must stage
    // the file in the field's pending flow, not process it directly
    // (#446 — a form-wide paste gets the same use/crop decision).
    fireEvent.paste(screen.getByText('Create Recipe'), {
      clipboardData: {files: [file], items: []},
    });
    expect(
      await screen.findByRole('button', {name: 'Use image'}),
    ).toBeInTheDocument();
    expect(mockUploadRecipeImage).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', {name: 'Use image'}));
    await userEvent.click(screen.getByText('Create Recipe'));
    await waitFor(() => {
      expect(mockUploadRecipeImage).toHaveBeenCalledWith(
        expect.anything(),
        file,
        'user-1',
        'new-recipe-id',
      );
    });
    await waitFor(() => {
      expect(screen.getByText('Recipe Created')).toBeInTheDocument();
    });
  }, 15_000);

  test('blocks saving while a selected image is still pending', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/add/manual"
          element={<ManualEntryPage />}
        />
        <Route
          path="/recipes/:recipeId"
          element={<div>Recipe Created</div>}
        />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<div>Recipe Created</div>}
        />
      </Routes>,
      {route: '/add/manual'},
    );
    await userEvent.type(titleField()!, 'New Recipe');
    await userEvent.type(screen.getAllByPlaceholderText('Name')[0]!, 'Flour');
    const textareas = screen.getAllByRole('textbox');
    await userEvent.type(textareas.at(-1)!, 'Mix ingredients');
    const file = new File(['pixels'], 'recipe.png', {type: 'image/png'});
    await userEvent.upload(
      document.querySelector('#recipe-image-upload') as HTMLElement,
      file,
    );
    // The image is pending (no "Use image" click): saving must be
    // guarded so the selection is not silently dropped (#406).
    expect(screen.getByRole('button', {name: 'Use image'})).toBeInTheDocument();
    // The DS pending-image view is a modal dialog (#1056), so the
    // submit button behind it is unreachable by pointer — fireEvent
    // dispatches the click anyway to exercise the host's guard.
    fireEvent.click(screen.getByText('Create Recipe'));
    await waitFor(() => {
      expect(
        screen.getByText(
          'Use, crop, or discard the selected image before saving.',
        ),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText('Recipe Created')).not.toBeInTheDocument();
    expect(mockUploadRecipeImage).not.toHaveBeenCalled();
  }, 15_000);
  test('blocks saving with the en-XA pending-image error (#465)', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/add/manual"
          element={<ManualEntryPage />}
        />
      </Routes>,
      {route: '/add/manual', locale: 'en-XA'},
    );
    await userEvent.type(screen.getByLabelText(/Title/), 'New Recipe');
    await userEvent.type(screen.getAllByPlaceholderText(/Name/)[0]!, 'Flour');
    const textareas = screen.getAllByRole('textbox');
    await userEvent.type(textareas.at(-1)!, 'Mix ingredients');
    const file = new File(['pixels'], 'recipe.png', {type: 'image/png'});
    await userEvent.upload(
      document.querySelector('#recipe-image-upload') as HTMLElement,
      file,
    );
    // The image is pending (no "Use image" click): saving must be
    // guarded, and the guard's message resolves through the catalog.
    // The pending dialog's own labels come from the DS voice object
    // (#1056), not the Lingui catalog, so they carry no "~" suffix.
    expect(
      screen.getByRole('button', {name: 'Use image'}),
    ).toBeInTheDocument();
    // The modal pending dialog makes the submit button unreachable
    // by pointer — fireEvent dispatches the click anyway to
    // exercise the host's guard.
    fireEvent.click(screen.getByText('Create Recipe~'));
    await waitFor(() => {
      expect(
        screen.getByText(
          'Use, crop, or discard the selected image before saving.~',
        ),
      ).toBeInTheDocument();
    });
    expect(mockUploadRecipeImage).not.toHaveBeenCalled();
  }, 15_000);
  test('renders the submit label from the en-XA Lingui catalog (#465)', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/add/manual"
          element={<ManualEntryPage />}
        />
      </Routes>,
      {route: '/add/manual', locale: 'en-XA'},
    );
    expect(screen.getByText('Create Recipe~')).toBeInTheDocument();
  });

});
