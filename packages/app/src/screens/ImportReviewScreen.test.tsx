import React from 'react';
import {act, fireEvent, waitFor} from '@testing-library/react-native';

import {makeRecipeDetail} from '../__tests__/fixtures/recipe';
import {makeStackProps, renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import type {AddStackParamList} from '../navigation/types';

import {ImportReviewScreen} from './ImportReviewScreen';

jest.mock('../lib/api');
jest.mock('../lib/supabase', () => ({supabase: {}}));

const mockTrack = jest.fn();
const mockCaptureException = jest.fn();

jest.mock('@eciperay/client', () => {
  const actual = jest.requireActual('@eciperay/client');
  return {
    ...actual,
    useAuth: jest.fn(() => ({
      session: {user: {id: 'user-1'}},
      isLoading: false,
    })),
    useAnalytics: jest.fn(() => ({
      track: mockTrack,
      captureException: mockCaptureException,
    })),
    uploadRecipeImageFromBase64: jest.fn(),
  };
});

const mockGet = eciperay.recipes.get as jest.Mock;
const mockAcceptImport = eciperay.recipes.acceptImport as jest.Mock;
const mockPatchProvenance = eciperay.recipes.patchProvenance as jest.Mock;
const mockStartImportEdits = eciperay.versions.startImportEdits as jest.Mock;
const mockParentNavigate = jest.fn();
const mockGetParent = jest.fn().mockReturnValue({navigate: mockParentNavigate});
const mockDispatch = jest.fn();
const mockGetState = jest.fn(() => ({
  routes: [{key: 'ImportReview-test', name: 'ImportReview'}],
}));
const stackProps = makeStackProps<AddStackParamList, 'ImportReview'>(
  'ImportReview',
  {recipeId: 'recipe-uuid-1'},
  {getParent: mockGetParent, dispatch: mockDispatch, getState: mockGetState},
);

const addStackReset = {
  type: 'RESET',
  payload: {index: 0, routes: [{name: 'AddScreen'}]},
};

describe('ImportReviewScreen', () => {
  beforeEach(() => {
    mockGet.mockResolvedValue(
      makeRecipeDetail({
        provenance: {source: 'import_url', detail: 'https://example.com'},
      }),
    );
    mockAcceptImport.mockResolvedValue(makeRecipeDetail());
    mockPatchProvenance.mockReset();
    mockPatchProvenance.mockResolvedValue(makeRecipeDetail());
    mockStartImportEdits.mockResolvedValue({
      id: 'version-draft-2',
      versionNumber: 2,
    });
    mockParentNavigate.mockReset();
    mockDispatch.mockReset();
    mockGetState.mockReset();
    mockGetState.mockImplementation(() => ({
      routes: [{key: 'ImportReview-test', name: 'ImportReview'}],
    }));
  });

  test('accepts import and navigates to recipe detail', async () => {
    const {findByText, getByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await fireEvent.press(getByText('Looks good'));
    await waitFor(() => {
      expect(mockAcceptImport).toHaveBeenCalledWith('recipe-uuid-1');
    });
    expect(mockParentNavigate).toHaveBeenCalledWith('Recipes', {
      screen: 'RecipeDetail',
      params: {recipeId: 'recipe-uuid-1'},
    });
    // #533: the completed import session is cleared from the Add stack.
    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining(addStackReset),
    );
  });

  test('does not re-save provenance that matches the stored record', async () => {
    const {findByText, getByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await fireEvent.press(getByText('Looks good'));
    await waitFor(() => {
      expect(mockAcceptImport).toHaveBeenCalledWith('recipe-uuid-1');
    });
    expect(mockPatchProvenance).not.toHaveBeenCalled();
  });

  test('blocks accept until a cookbook provenance value is entered', async () => {
    mockGet.mockResolvedValue(
      makeRecipeDetail({
        provenance: {source: 'import_cookbook_photo', detail: null},
      }),
    );
    const {findByText, getByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await fireEvent.press(getByText('Looks good'));
    expect(
      await findByText(
        'Enter the cookbook this recipe came from before saving.',
      ),
    ).toBeTruthy();
    expect(mockAcceptImport).not.toHaveBeenCalled();
    expect(mockPatchProvenance).not.toHaveBeenCalled();
  });

  test('shows error when accept fails', async () => {
    mockAcceptImport.mockRejectedValue(new Error('Accept failed'));
    const {findByText, getByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await fireEvent.press(getByText('Looks good'));
    expect(await findByText('Accept failed')).toBeTruthy();
  });

  test('renders hero image when recipe has imageUrl', async () => {
    mockGet.mockResolvedValue(
      makeRecipeDetail({imageUrl: 'https://example.com/pasta.jpg'}),
    );
    const {findByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
  });

  test('uses v1 label when version number is missing', async () => {
    mockGet.mockResolvedValue({
      ...makeRecipeDetail(),
      versionNumber: undefined,
    });
    const {findByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText(/imported recipe \(v1\)/i)).toBeTruthy();
  });

  test('shows error when start edits fails', async () => {
    mockStartImportEdits.mockRejectedValue(new Error('Draft failed'));
    const {findByText, getByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await fireEvent.press(getByText('Make edits'));
    expect(await findByText('Draft failed')).toBeTruthy();
  });

  test('shows pending labels while actions are running', async () => {
    let resolveAccept: (value: unknown) => void = () => {};
    mockAcceptImport.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveAccept = resolve;
        }),
    );
    const {findByText, getByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await act(async () => {
      await fireEvent.press(getByText('Looks good'));
    });
    expect(getByText('Saving…')).toBeTruthy();
    await act(async () => {
      resolveAccept(makeRecipeDetail());
    });
    await waitFor(() => {
      expect(mockAcceptImport).toHaveBeenCalled();
    });
  });

  test('shows creating draft label while starting edits', async () => {
    let resolveEdits: (value: unknown) => void = () => {};
    mockStartImportEdits.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveEdits = resolve;
        }),
    );
    const {findByText, getByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await act(async () => {
      await fireEvent.press(getByText('Make edits'));
    });
    expect(getByText('Creating draft…')).toBeTruthy();
    await act(async () => {
      resolveEdits({id: 'version-draft-2', versionNumber: 2});
    });
    await waitFor(() => {
      expect(mockStartImportEdits).toHaveBeenCalled();
    });
  });

  test('starts import edits and navigates to edit version', async () => {
    const {findByText, getByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await fireEvent.press(getByText('Make edits'));
    await waitFor(() => {
      expect(mockStartImportEdits).toHaveBeenCalledWith('recipe-uuid-1');
    });
    expect(mockParentNavigate).toHaveBeenCalledWith('Recipes', {
      screen: 'EditVersion',
      params: {recipeId: 'recipe-uuid-1', versionId: 'version-draft-2'},
    });
    // #533: the improve path also clears the completed import session.
    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining(addStackReset),
    );
  });

  test('stale accept completion does not reset a newer Add stack', async () => {
    // The review left the Add stack while the accept was in flight (the
    // user backed out and started something newer): the reset is skipped
    // so the newer screen survives.
    mockGetState.mockImplementation(() => ({
      routes: [{key: 'ManualEntry-test', name: 'ManualEntry'}],
    }));
    const {findByText, getByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await fireEvent.press(getByText('Looks good'));
    await waitFor(() => {
      expect(mockAcceptImport).toHaveBeenCalledWith('recipe-uuid-1');
    });
    await waitFor(() => {
      expect(mockParentNavigate).toHaveBeenCalled();
    });
    expect(mockDispatch).not.toHaveBeenCalled();
  });
});

describe('ImportReviewScreen post-import crash guard (#1098)', () => {
  beforeEach(() => {
    mockTrack.mockReset();
    mockCaptureException.mockReset();
    mockAcceptImport.mockResolvedValue(makeRecipeDetail());
    mockPatchProvenance.mockReset();
    mockPatchProvenance.mockResolvedValue(makeRecipeDetail());
  });

  test('tracks import_review_opened once the review renders', async () => {
    mockGet.mockResolvedValue(
      makeRecipeDetail({
        provenance: {source: 'import_url', detail: 'https://example.com'},
      }),
    );
    const {findByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await waitFor(() => {
      expect(mockTrack).toHaveBeenCalledWith('import_review_opened', {
        recipe_id: 'recipe-uuid-1',
      });
    });
    expect(mockCaptureException).not.toHaveBeenCalled();
  });

  test('renders the review for a freshly imported recipe whose arrays are null', async () => {
    mockGet.mockResolvedValue({
      ...makeRecipeDetail({
        provenance: {source: 'import_url', detail: 'https://example.com'},
      }),
      ingredients: null,
      instructions: null,
      tags: null,
    });
    const {findByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await waitFor(() => {
      expect(mockTrack).toHaveBeenCalledWith('import_review_opened', {
        recipe_id: 'recipe-uuid-1',
      });
    });
  });

  test('captures a preview-mapping failure and still renders instead of throwing', async () => {
    mockGet.mockResolvedValue({
      ...makeRecipeDetail({
        provenance: {source: 'import_url', detail: 'https://example.com'},
      }),
      // A null entry inside the array still throws in the mapping:
      // the screen must capture it with its stage and stay alive.
      ingredients: [null],
    });
    const {findByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    expect(
      await findByText(/could not be previewed/),
    ).toBeTruthy();
    await waitFor(() => {
      expect(mockCaptureException).toHaveBeenCalledWith(expect.anything(), {
        stage: 'import_review_preview',
        recipe_id: 'recipe-uuid-1',
      });
    });
    expect(mockTrack).not.toHaveBeenCalledWith(
      'import_review_opened',
      expect.anything(),
    );
  });
});

describe('ImportReviewScreen provenance arms (#787 tranche C)', () => {
  beforeEach(() => {
    mockGet.mockResolvedValue(
      makeRecipeDetail({
        provenance: {source: 'import_url', detail: 'https://example.com'},
      }),
    );
    mockAcceptImport.mockResolvedValue(makeRecipeDetail());
    mockPatchProvenance.mockReset();
    mockPatchProvenance.mockResolvedValue(makeRecipeDetail());
  });

  test('accepts a server-derived provenance without patching it', async () => {
    mockGet.mockResolvedValue(
      makeRecipeDetail({
        provenance: {source: 'import_text', detail: null},
      }),
    );
    const {findByText, getByText} = await renderWithProviders(
      <ImportReviewScreen {...stackProps} />,
    );
    expect(await findByText('Review Import')).toBeTruthy();
    await fireEvent.press(getByText('Looks good'));
    await waitFor(() => {
      expect(mockAcceptImport).toHaveBeenCalledWith('recipe-uuid-1');
    });
    expect(mockPatchProvenance).not.toHaveBeenCalled();
  });

  test('patches provenance when the value is edited before accepting', async () => {
    const {findByText, getByDisplayValue, getByText} =
      await renderWithProviders(<ImportReviewScreen {...stackProps} />);
    expect(await findByText('Review Import')).toBeTruthy();
    await fireEvent.changeText(
      getByDisplayValue('https://example.com'),
      'https://other.example.com',
    );
    await fireEvent.press(getByText('Looks good'));
    await waitFor(() => {
      expect(mockPatchProvenance).toHaveBeenCalledWith('recipe-uuid-1', {
        source: 'import_url',
        detail: 'https://other.example.com',
      });
    });
    expect(mockAcceptImport).toHaveBeenCalledWith('recipe-uuid-1');
  });

  test('patches provenance when the type is changed before accepting', async () => {
    const {findByText, getByText, getByDisplayValue, getByLabelText} =
      await renderWithProviders(<ImportReviewScreen {...stackProps} />);
    expect(await findByText('Review Import')).toBeTruthy();
    // Since @spudly/ui 16.2 (DS #991) the provenance SelectField is the
    // platform Picker on native: fire its onValueChange with the
    // Cookbook option's value instead of pressing option rows.
    await act(async () => {
      fireEvent(getByLabelText('Provenance'), 'onValueChange', 'cookbook');
    });
    // The type change keeps the entered value; replacing it under the
    // Cookbook type resolves to a cookbook provenance record.
    await fireEvent.changeText(
      getByDisplayValue('https://example.com'),
      'My Cookbook',
    );
    await fireEvent.press(getByText('Looks good'));
    await waitFor(() => {
      expect(mockPatchProvenance).toHaveBeenCalledWith('recipe-uuid-1', {
        source: 'import_cookbook_photo',
        detail: 'My Cookbook',
      });
    });
    expect(mockAcceptImport).toHaveBeenCalledWith('recipe-uuid-1');
  });
});
