import {
  queryKeys,
  recipeDetailToInput,
  recipeVersionDetailToInput,
  revertVersionScalar,
  uploadRecipeImageFromBase64,
  useAuth,
} from '@eciperay/client';
import type {RecipeInput} from '@eciperay/types';
import React from 'react';
import {act, fireEvent, waitFor} from '@testing-library/react-native';

import {manipulateAsync} from 'expo-image-manipulator';

import {
  makeRecipeDetail,
  makeRecipeVersionDetail,
} from '../../__tests__/fixtures/recipe';
import {makeQueryClient, renderWithProviders} from '../../__tests__/testUtils';
import {eciperay} from '../../lib/api';
import {
  confirmPhotoLibraryAccess,
  ensureCameraPermission,
} from '../../lib/androidPermissions';

import {RecipeForm} from './RecipeForm';

jest.mock('../../lib/api', () => ({
  eciperay: {
    tags: {list: jest.fn()},
    ai: {
      generateImage: jest.fn(),
      generateDescription: jest.fn(),
      linkIngredients: jest.fn(),
    },
  },
}));
jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(),
  SaveFormat: {JPEG: 'jpeg', PNG: 'png'},
}));
jest.mock('../../lib/supabase', () => ({supabase: {}}));
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
  launchCamera: jest.fn(),
}));
jest.mock('../../lib/androidPermissions', () => ({
  confirmPhotoLibraryAccess: jest.fn().mockResolvedValue(true),
  ensureCameraPermission: jest.fn().mockResolvedValue(true),
}));

jest.mock('@eciperay/client', () => {
  const actual = jest.requireActual('@eciperay/client');
  return {
    ...actual,
    useAuth: jest.fn(() => ({
      session: {user: {id: 'user-1'}},
      isLoading: false,
    })),
    uploadRecipeImageFromBase64: jest.fn(),
    revertVersionScalar: jest.fn(actual.revertVersionScalar),
  };
});

const mockListTags = eciperay.tags.list as jest.Mock;
const mockGenerateImage = eciperay.ai.generateImage as jest.Mock;
const mockGenerateDescription = eciperay.ai.generateDescription as jest.Mock;
const mockUploadRecipeImageFromBase64 =
  uploadRecipeImageFromBase64 as jest.Mock;
const mockRevertVersionScalar = revertVersionScalar as jest.Mock;
const mockUseAuth = useAuth as jest.Mock;
const mockLinkIngredients = eciperay.ai.linkIngredients as jest.Mock;
const mockManipulate = manipulateAsync as jest.Mock;
const mockConfirmLibrary = confirmPhotoLibraryAccess as jest.Mock;
const mockCameraPermission = ensureCameraPermission as jest.Mock;

type OnSubmit = (
  input: RecipeInput,
  pendingImage?: {base64: string; contentType: string},
) => Promise<void>;

const mockOnSubmit = (): jest.MockedFunction<OnSubmit> =>
  jest
    .fn()
    .mockImplementation(() =>
      Promise.resolve(),
    ) as jest.MockedFunction<OnSubmit>;

const renderForm = async (ui: React.ReactElement) => {
  const queryClient = makeQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.tags(),
    queryFn: () => mockListTags(),
  });
  return renderWithProviders(ui, queryClient);
};

describe('RecipeForm', () => {
  beforeEach(() => {
    const actual = jest.requireActual('@eciperay/client');
    mockRevertVersionScalar.mockImplementation(actual.revertVersionScalar);
    mockUseAuth.mockReturnValue({
      session: {user: {id: 'user-1'}},
      isLoading: false,
    });
    mockListTags.mockResolvedValue([]);
    mockUseAuth.mockReturnValue({
      session: {user: {id: 'user-1'}},
      isLoading: false,
    });
    mockGenerateImage.mockReset();
    mockGenerateImage.mockResolvedValue({
      imageBase64: btoa('pixels'),
      contentType: 'image/png',
    });
    mockGenerateDescription.mockReset();
    mockGenerateDescription.mockResolvedValue({
      description: 'A fresh AI-written description.',
    });
    mockUploadRecipeImageFromBase64.mockReset();
    mockUploadRecipeImageFromBase64.mockResolvedValue(
      'https://cdn.example/recipe.png',
    );
  });

  // DS 14 (#640): native drag-reorder is not expressible through
  // the RecipeFormPage data props — renderDragHandle needs a
  // DraggableFlatList container the page does not expose on native
  // (web binds dnd-kit). These four tests stay skipped until the DS
  // grows a native reorder affordance; the host-side gap is noted
  // on PR #640's description for a DS follow-up.
  test.skip('renders drag handles for reordering ingredients and instructions', async () => {
    const {getByLabelText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={mockOnSubmit()}
      />,
    );

    expect(getByLabelText('Reorder ingredient 1')).toBeTruthy();
    expect(getByLabelText('Reorder step 1')).toBeTruthy();
  });

  test.skip('renders reorder labels from the en-XA Lingui catalog (#465)', async () => {
    const queryClient = makeQueryClient();
    await queryClient.prefetchQuery({
      queryKey: queryKeys.tags(),
      queryFn: () => mockListTags(),
    });
    const {getByLabelText} = await renderWithProviders(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={mockOnSubmit()}
      />,
      queryClient,
      {locale: 'en-XA'},
    );

    expect(getByLabelText('Reorder ingredient 1~')).toBeTruthy();
    expect(getByLabelText('Reorder step 1~')).toBeTruthy();
  });

  test('renders the pending-image action through the DS voice (#813)', async () => {
    const {launchImageLibrary} = require('react-native-image-picker');
    launchImageLibrary.mockResolvedValue({
      assets: [
        {
          uri: 'file://recipe.png',
          base64: btoa('pixels'),
          type: 'image/png',
          fileSize: 6,
          width: 1200,
          height: 900,
        },
      ],
    });
    const queryClient = makeQueryClient();
    await queryClient.prefetchQuery({
      queryKey: queryKeys.tags(),
      queryFn: () => mockListTags(),
    });
    const {getByLabelText, getByText, findByText} = await renderWithProviders(
      <RecipeForm
        initial={{
          title: 'New Recipe',
          servings: 4,
          ingredients: [],
          instructions: [],
          tagIds: [],
        }}
        submitLabel="Create"
        onSubmit={mockOnSubmit()}
      />,
      queryClient,
      {locale: 'en-XA'},
    );
    await fireEvent.press(getByText('Browse images'));
    // The pending-image dialog renders through the DS voice object
    // (#1056): its actions carry the voice's labels, not the host's
    // Lingui catalog strings.
    expect(await findByText('Use image')).toBeTruthy();
    expect(getByText('Use image')).toBeTruthy();
  });

  test.skip('reorders ingredients before submit', async () => {
    const onSubmit = mockOnSubmit();
    const {getByLabelText, getByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );

    await act(async () => {
      await fireEvent.press(getByLabelText('Mock reorder i-2'));
    });
    await fireEvent.press(getByText('Save'));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
    const submitted = onSubmit.mock.calls[0][0];
    expect(submitted.ingredients.map(ingredient => ingredient.name)).toEqual([
      'Salt',
      'Flour',
    ]);
    expect(
      submitted.ingredients.map(ingredient => ingredient.sortOrder),
    ).toEqual([0, 1]);
  });

  test.skip('reorders instructions before submit', async () => {
    const onSubmit = mockOnSubmit();
    const {getByLabelText, getByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );

    await fireEvent.press(getByLabelText('Mock reorder ins-2'));
    await fireEvent.press(getByText('Save'));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
    const submitted = onSubmit.mock.calls[0][0];
    expect(submitted.instructions.map(instruction => instruction.body)).toEqual(
      ['Bake at 350°F', 'Mix dry ingredients'],
    );
    expect(
      submitted.instructions.map(instruction => instruction.stepNumber),
    ).toEqual([1, 2]);
  });

  test('submits recipe input', async () => {
    const onSubmit = mockOnSubmit();
    const {getByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.press(getByText('Save'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
  });

  test('shows generic error on non-Error failure', async () => {
    const onSubmit = jest.fn().mockRejectedValue('nope');
    const {getByText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.press(getByText('Save'));
    expect(await findByText('Failed to save')).toBeTruthy();
  });

  test('shows error on failed submit', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error('Save failed'));
    const {getByText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.press(getByText('Save'));
    expect(await findByText('Save failed')).toBeTruthy();
  });

  test('adds and removes ingredients and instructions', async () => {
    const onSubmit = mockOnSubmit();
    const {getAllByText, getByText, getAllByPlaceholderText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.changeText(getAllByPlaceholderText('Qty')[0], '3');
    await fireEvent.changeText(getAllByPlaceholderText('Qty')[0], '');
    await fireEvent.changeText(getAllByPlaceholderText('Unit')[0], 'cups');
    await fireEvent.changeText(getAllByPlaceholderText('Unit')[0], '');
    await fireEvent.press(getAllByText('+ Add')[0]);
    await fireEvent.press(getAllByText('Remove')[0]);
    await fireEvent.press(getAllByText('+ Add')[1]);
    await fireEvent.press(getAllByText('Remove').at(-1)!);
    await fireEvent.press(getByText('Save'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
  });

  test('updates instruction body text', async () => {
    const {getByDisplayValue} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    const step = getByDisplayValue('Mix dry ingredients');
    await fireEvent.changeText(step, 'Updated step');
    expect(step.props.value).toBe('Updated step');
  });

  test('renders section/group headings and step titles, and adds heading rows (#896)', async () => {
    const onSubmit = mockOnSubmit();
    const base = makeRecipeDetail();
    const {getAllByText, getByDisplayValue, getByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput({
          ...base,
          ingredients: [
            {
              id: 'i-h',
              recipeVersionId: base.versionId,
              sortOrder: 0,
              kind: 'heading',
              name: 'Dry goods',
              quantity: null,
              unit: null,
              notes: null,
              isOptional: false,
            },
            ...base.ingredients.map((ingredient, index) => ({
              ...ingredient,
              sortOrder: index + 1,
            })),
          ],
          instructions: [
            {
              id: 'ins-h',
              recipeVersionId: base.versionId,
              stepNumber: 1,
              kind: 'heading',
              title: null,
              body: 'For the crust',
              estimatedDurationMin: null,
              ingredientReferences: [],
            },
            {...base.instructions[0]!, stepNumber: 2, title: 'Make the dough'},
            {...base.instructions[1]!, stepNumber: 3},
          ],
        })}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    expect(getByDisplayValue('For the crust')).toBeTruthy();
    expect(getByDisplayValue('Dry goods')).toBeTruthy();
    // The step title field edits through to the submitted input.
    const titleField = getByDisplayValue('Make the dough');
    await fireEvent.changeText(titleField, 'Make the dough well');
    // Both lists offer the add-heading action; the second is the
    // instruction list's (ingredients render first).
    const addHeadingButtons = getAllByText('+ Add heading');
    expect(addHeadingButtons).toHaveLength(2);
    await fireEvent.press(addHeadingButtons[0]!);
    await fireEvent.press(getAllByText('+ Add heading')[1]!);
    await fireEvent.press(getByText('Save'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
    const submitted = onSubmit.mock.calls[0]![0];
    expect(
      submitted.instructions.filter(row => row.kind === 'heading'),
    ).toHaveLength(2);
    expect(
      submitted.instructions.find(row => row.title === 'Make the dough well'),
    ).toBeTruthy();
    expect(
      submitted.ingredients.filter(row => row.kind === 'heading'),
    ).toHaveLength(2);
  });

  test('renders a component recipe row as a plain ingredient row and preserves its reference on submit (#1063)', async () => {
    const onSubmit = mockOnSubmit();
    const base = makeRecipeDetail();
    const {getAllByPlaceholderText, getByDisplayValue, getByText} =
      await renderForm(
        <RecipeForm
          initial={recipeDetailToInput({
            ...base,
            ingredients: [
              {
                id: 'i-comp',
                recipeVersionId: base.versionId,
                sortOrder: 0,
                kind: 'recipe',
                name: 'Pizza dough',
                quantity: 1,
                unit: null,
                notes: null,
                isOptional: false,
                componentRecipeId: 'recipe-dough',
              },
            ],
          })}
          submitLabel="Save"
          onSubmit={onSubmit}
        />,
      );
    expect(getByDisplayValue('Pizza dough')).toBeTruthy();
    // The DS-boundary mapping crosses a 'recipe' row as an
    // 'ingredient' row, so it renders the editable quantity field a
    // plain ingredient row gets (a heading row renders its name only).
    const qtyFields = getAllByPlaceholderText('Qty');
    expect(qtyFields).toHaveLength(1);
    expect(qtyFields[0]!.props.value).toBe('1');
    await fireEvent.press(getByText('Save'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
    // The host's own form state keeps the original kind and the
    // component reference, so an unrelated edit never drops them.
    expect(onSubmit.mock.calls[0]![0].ingredients[0]).toMatchObject({
      kind: 'recipe',
      componentRecipeId: 'recipe-dough',
    });
  });

  test('submits string quantity as a number', async () => {
    const onSubmit = mockOnSubmit();
    const {getByText, getAllByPlaceholderText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.changeText(getAllByPlaceholderText('Qty')[0], '1.5');
    await fireEvent.press(getByText('Save'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
    expect(onSubmit.mock.calls[0][0].ingredients[0].quantity).toBe(1.5);
  });

  test('renders null quantity ingredient as empty qty field', async () => {
    const recipe = recipeDetailToInput(
      makeRecipeDetail({
        ingredients: [
          {
            id: 'i-salt',
            recipeVersionId: 'version-uuid-1',
            sortOrder: 0,
            kind: 'ingredient',
            name: 'Salt',
            quantity: null,
            unit: null,
            notes: null,
            isOptional: false,
          },
        ],
      }),
    );
    const {getAllByPlaceholderText} = await renderForm(
      <RecipeForm
        initial={recipe}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    expect(getAllByPlaceholderText('Qty')[0].props.value).toBe('');
  });

  test('renders empty initial state and updates metadata fields', async () => {
    const {getAllByDisplayValue} = await renderForm(
      <RecipeForm
        initial={{
          title: '',
          servings: 4,
          ingredients: [],
          instructions: [],
          tagIds: [],
        }}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    const titleInput = getAllByDisplayValue('')[0];
    await fireEvent.changeText(titleInput, 'New Title');
    await fireEvent.changeText(getAllByDisplayValue('4')[0], '6');
    expect(titleInput.props.value).toBe('New Title');
  });

  test('generates a description', async () => {
    const {getByLabelText, findByDisplayValue} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate description'));
    await waitFor(() => {
      expect(mockGenerateDescription).toHaveBeenCalledWith({
        title: 'Test Recipe',
        ingredients: ['Flour', 'Salt'],
        instructions: ['Mix dry ingredients', 'Bake at 350°F'],
        prepTimeMin: 15,
        cookTimeMin: 30,
        totalTimeMin: 45,
      });
    });
    expect(
      await findByDisplayValue('A fresh AI-written description.'),
    ).toBeTruthy();
  });

  test('generates a description with a null total time when the recipe has none (#899)', async () => {
    const {getByLabelText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail({totalTimeMin: null}))}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate description'));
    await waitFor(() => {
      expect(mockGenerateDescription).toHaveBeenCalledWith(
        expect.objectContaining({totalTimeMin: null}),
      );
    });
  });

  test('generates an image and uploads it when editing', async () => {
    const {getByLabelText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate image'));
    await waitFor(() => {
      expect(mockGenerateImage).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(mockUploadRecipeImageFromBase64).toHaveBeenCalled();
    });
  });

  test('defers AI-generated images on create until submit', async () => {
    const onSubmit = mockOnSubmit();
    const {getByLabelText} = await renderForm(
      <RecipeForm
        initial={{
          title: 'New Recipe',
          servings: 4,
          ingredients: [],
          instructions: [],
          tagIds: [],
        }}
        submitLabel="Create"
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.press(getByLabelText('Generate image'));
    await waitFor(() => {
      expect(mockGenerateImage).toHaveBeenCalled();
    });
    expect(mockUploadRecipeImageFromBase64).not.toHaveBeenCalled();
    expect(getByLabelText('Recipe preview')).toBeTruthy();
  });

  test('requires a title before generating', async () => {
    const {getByLabelText} = await renderForm(
      <RecipeForm
        initial={{
          title: '',
          servings: 4,
          ingredients: [],
          instructions: [],
          tagIds: [],
        }}
        submitLabel="Create"
        onSubmit={jest.fn()}
      />,
    );
    expect(
      getByLabelText('Generate image').props.accessibilityState,
    ).toMatchObject({disabled: true});
    expect(
      getByLabelText('Generate description').props.accessibilityState,
    ).toMatchObject({disabled: true});
  });

  test('requires sign-in before generating an image', async () => {
    mockUseAuth.mockReturnValue({session: null, isLoading: false});
    const {getByLabelText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate image'));
    expect(await findByText('Sign in to generate images')).toBeTruthy();
  });

  test('shows description generation errors', async () => {
    mockGenerateDescription.mockRejectedValueOnce(
      new Error('OpenAI unavailable'),
    );
    const {getByLabelText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate description'));
    expect(await findByText('OpenAI unavailable')).toBeTruthy();
  });

  test('shows generic description generation errors', async () => {
    mockGenerateDescription.mockRejectedValueOnce('service down');
    const {getByLabelText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(
          makeRecipeDetail({prepTimeMin: null, cookTimeMin: null}),
        )}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate description'));
    expect(await findByText('Failed to generate description')).toBeTruthy();
    expect(mockGenerateDescription).toHaveBeenCalledWith(
      expect.objectContaining({prepTimeMin: null, cookTimeMin: null}),
    );
  });

  test('shows image generation errors', async () => {
    mockGenerateImage.mockRejectedValueOnce(
      new Error('Image model unavailable'),
    );
    const {getByLabelText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate image'));
    expect(await findByText('Image model unavailable')).toBeTruthy();
  });

  test('shows generic image generation errors', async () => {
    mockGenerateImage.mockRejectedValueOnce('model offline');
    const {getByLabelText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate image'));
    expect(await findByText('Failed to generate image')).toBeTruthy();
  });

  test('removes the current image through the DS image view (#554)', async () => {
    const {getByText, getByLabelText, queryByLabelText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(
          makeRecipeDetail({imageUrl: 'https://cdn.example/recipe.png'}),
        )}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    // B7 T3 (#554): the DS RecipeImageView renders its Remove action
    // while a preview shows (the #124 contract's onRemoveImage); the
    // host's remove handler clears the image, superseding the retired
    // host field's no-remove treatment from #407.
    expect(getByLabelText('Recipe preview')).toBeTruthy();
    await fireEvent.press(getByText('Remove image'));
    await waitFor(() => {
      expect(queryByLabelText('Recipe preview')).toBeNull();
    });
  });

  test('removes a generated image through the DS image view (#554)', async () => {
    const {getByLabelText, getByText, queryByLabelText} = await renderForm(
      <RecipeForm
        initial={{
          title: 'New Recipe',
          servings: 4,
          ingredients: [],
          instructions: [],
          tagIds: [],
        }}
        submitLabel="Create"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate image'));
    await waitFor(() => {
      expect(mockGenerateImage).toHaveBeenCalled();
    });
    expect(getByLabelText('Recipe preview')).toBeTruthy();
    await fireEvent.press(getByText('Remove image'));
    await waitFor(() => {
      expect(queryByLabelText('Recipe preview')).toBeNull();
    });
  });

  test('requires sign-in before generating a description', async () => {
    mockUseAuth.mockReturnValue({session: null, isLoading: false});
    const {getByLabelText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate description'));
    expect(await findByText('Sign in to generate descriptions')).toBeTruthy();
  });

  test('shows upload errors when editing', async () => {
    mockUploadRecipeImageFromBase64.mockRejectedValueOnce(
      new Error('Upload failed'),
    );
    const {getByLabelText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate image'));
    expect(await findByText('Upload failed')).toBeTruthy();
  });

  test('shows generic upload errors when editing', async () => {
    mockUploadRecipeImageFromBase64.mockRejectedValueOnce('network error');
    const {getByLabelText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByLabelText('Generate image'));
    expect(await findByText('Failed to upload image')).toBeTruthy();
  });

  test('requires sign-in before uploading an image', async () => {
    mockUseAuth.mockReturnValue({session: null, isLoading: false});
    const {getByText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    const {launchImageLibrary} = require('react-native-image-picker');
    launchImageLibrary.mockResolvedValue({
      assets: [
        {
          uri: 'file://recipe.png',
          base64: btoa('pixels'),
          type: 'image/png',
          fileSize: 6,
        },
      ],
    });
    // B7 T3 (#554): the pick intent is the DS image view's browse
    // action; the host opens its own picker flow from it.
    await fireEvent.press(getByText('Browse images'));
    // #406: the picked image is pending until used (or cropped) — the
    // host's sign-in check runs when the pending image is confirmed.
    await fireEvent.press(await findByText('Use image'));
    expect(await findByText('Sign in to upload images')).toBeTruthy();
  });

  test('shows image pick validation errors', async () => {
    const {launchImageLibrary} = require('react-native-image-picker');
    launchImageLibrary.mockResolvedValue({
      assets: [{uri: 'file://recipe.png', type: 'image/png'}],
    });
    const {getByText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(getByText('Browse images'));
    expect(await findByText('Failed to read image')).toBeTruthy();
  });

  test('shows image pick validation errors from the en-XA catalog (#465)', async () => {
    const {launchImageLibrary} = require('react-native-image-picker');
    launchImageLibrary.mockResolvedValue({
      assets: [{uri: 'file://recipe.png', type: 'image/png'}],
    });
    const queryClient = makeQueryClient();
    await queryClient.prefetchQuery({
      queryKey: queryKeys.tags(),
      queryFn: () => mockListTags(),
    });
    const {getByText, findByText} = await renderWithProviders(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
      queryClient,
      {locale: 'en-XA'},
    );
    await fireEvent.press(getByText('Browse images'));
    // The asset has no base64 data: the error must resolve through the
    // catalog (en-XA marker), not the exception's English message.
    expect(await findByText('Failed to read image~')).toBeTruthy();
  });

  test('passes pending image to onSubmit when creating', async () => {
    const onSubmit = mockOnSubmit();
    const {getByLabelText, getByText} = await renderForm(
      <RecipeForm
        initial={{
          title: 'New Recipe',
          servings: 4,
          ingredients: [],
          instructions: [],
          tagIds: [],
        }}
        submitLabel="Create"
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.press(getByLabelText('Generate image'));
    await waitFor(() => {
      expect(mockGenerateImage).toHaveBeenCalled();
    });
    await fireEvent.press(getByText('Create'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({title: 'New Recipe', imageUrl: null}),
        {base64: btoa('pixels'), contentType: 'image/png'},
      );
    });
  });

  test('blocks submit while a picked image is still pending', async () => {
    const {launchImageLibrary} = require('react-native-image-picker');
    launchImageLibrary.mockResolvedValue({
      assets: [
        {
          uri: 'file://recipe.png',
          base64: btoa('pixels'),
          type: 'image/png',
          fileSize: 6,
          width: 1200,
          height: 900,
        },
      ],
    });
    const onSubmit = mockOnSubmit();
    const {getByLabelText, getByText, findByText} = await renderForm(
      <RecipeForm
        initial={{
          title: 'New Recipe',
          servings: 4,
          ingredients: [],
          instructions: [],
          tagIds: [],
        }}
        submitLabel="Create"
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.press(getByText('Browse images'));
    await waitFor(() => {
      expect(getByText('Use image')).toBeTruthy();
    });
    // The picked image is still pending (not used, cropped, or discarded):
    // saving now must refuse instead of silently dropping the selection.
    await fireEvent.press(getByText('Create'));
    expect(
      await findByText(
        'Use, crop, or discard the selected image before saving.',
      ),
    ).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    await fireEvent.press(getByLabelText('Discard selected image'));
    await fireEvent.press(getByText('Create'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
  });

  test('shows parent version diff UI and reverts changed title', async () => {
    const parentVersion = makeRecipeVersionDetail({
      title: 'Original Title',
      description: 'Original description',
      servings: 4,
      prepTimeMin: 10,
      cookTimeMin: 20,
      totalTimeMin: null,
      sourceUrl: 'https://example.com/source',
      imageUrl: 'https://example.com/parent.jpg',
      tags: [
        {
          id: 'tag-1',
          userId: null,
          name: 'Dinner',
          color: '#6366f1',
          isPreset: false,
        },
      ],
    });
    const initial = {
      ...recipeVersionDetailToInput(parentVersion),
      title: 'Changed Title',
      description: 'Changed description',
      servings: 6,
      prepTimeMin: 5,
      cookTimeMin: 25,
      totalTimeMin: null,
      sourceUrl: 'https://other.com',
      imageUrl: 'https://example.com/changed.jpg',
      tagIds: ['tag-2'],
      ingredients: [
        {
          sortOrder: 0,
          name: 'Changed flour',
          quantity: 2,
          unit: 'cups',
          notes: null,
          isOptional: false,
        },
      ],
      instructions: [{stepNumber: 1, body: 'Changed step'}],
    };

    const {getByText, getByLabelText, queryByText, getAllByText} =
      await renderForm(
        <RecipeForm
          initial={initial}
          parentVersion={parentVersion}
          submitLabel="Save"
          onSubmit={mockOnSubmit()}
        />,
      );

    expect(getByText(/Ingredients changed from parent version/)).toBeTruthy();
    expect(getByText('Revert to: Dinner')).toBeTruthy();

    await fireEvent.press(getByText('Revert to: Original Title'));
    expect(getByLabelText('Title')).toHaveProp('value', 'Original Title');
    await fireEvent.press(getByText('Revert to: Original description'));
    await fireEvent.press(getByText('Revert to: 4'));
    await fireEvent.press(getByText('Revert to: 10 min'));
    await fireEvent.press(getByText('Revert to: 20 min'));
    await fireEvent.press(getByText('Revert to: parent.jpg'));
    await fireEvent.press(getByText('Revert to: https://example.com/source'));

    await fireEvent.press(getByText('Revert to: Dinner'));
    await waitFor(() => {
      expect(queryByText('Revert to: Dinner')).toBeNull();
    });

    const listRevertButtons = getAllByText('Revert');
    await fireEvent.press(listRevertButtons[0]);
    await fireEvent.press(listRevertButtons[1]);
  });

  test('renders parent list summaries from the en-XA catalog (#465)', async () => {
    const parentVersion = makeRecipeVersionDetail({
      ingredients: [
        {
          id: 'i-1',
          recipeVersionId: 'v-1',
          sortOrder: 0,
          kind: 'ingredient',
          name: 'Flour',
          quantity: 1,
          unit: 'cup',
          notes: null,
          isOptional: false,
        },
        {
          id: 'i-2',
          recipeVersionId: 'v-1',
          sortOrder: 1,
          kind: 'ingredient',
          name: 'Sugar',
          quantity: 2,
          unit: 'tbsp',
          notes: null,
          isOptional: false,
        },
        {
          id: 'i-3',
          recipeVersionId: 'v-1',
          sortOrder: 2,
          kind: 'ingredient',
          name: 'Salt',
          quantity: null,
          unit: null,
          notes: null,
          isOptional: false,
        },
      ],
      instructions: [
        {
          id: 's-1',
          recipeVersionId: 'v-1',
          stepNumber: 1,
          kind: 'step',
          title: null,
          body: 'Mix',
          estimatedDurationMin: null,
          ingredientReferences: [],
        },
        {
          id: 's-2',
          recipeVersionId: 'v-1',
          stepNumber: 2,
          kind: 'step',
          title: null,
          body: 'Bake',
          estimatedDurationMin: null,
          ingredientReferences: [],
        },
      ],
    });
    const initial = {
      ...recipeVersionDetailToInput(parentVersion),
      ingredients: [
        {
          sortOrder: 0,
          name: 'Changed flour',
          quantity: 2,
          unit: 'cups',
          notes: null,
          isOptional: false,
        },
      ],
      instructions: [{stepNumber: 1, body: 'Changed step'}],
    };
    const queryClient = makeQueryClient();
    await queryClient.prefetchQuery({
      queryKey: queryKeys.tags(),
      queryFn: () => mockListTags(),
    });
    const {getByText} = await renderWithProviders(
      <RecipeForm
        initial={initial}
        parentVersion={parentVersion}
        submitLabel="Save"
        onSubmit={mockOnSubmit()}
      />,
      queryClient,
      {locale: 'en-XA'},
    );
    // The summary prose (count sentence + overflow suffix) resolves
    // through the catalog; only the parent's own names stay as entered.
    expect(
      getByText(
        'Ingredients changed from parent version (Parent had 3 ingredients: Flour, Sugar (+1 more)~)~',
      ),
    ).toBeTruthy();
    expect(
      getByText(
        'Instructions changed from parent version (Parent had 2 steps: Mix (+1 more)~)~',
      ),
    ).toBeTruthy();
  });

  test('uses fallback values when reverting null title and servings', async () => {
    mockRevertVersionScalar.mockImplementation((parent, field) => {
      if (
        field === 'title' ||
        field === 'servings' ||
        field === 'description' ||
        field === 'imageUrl' ||
        field === 'sourceUrl'
      ) {
        return null;
      }
      const actual = jest.requireActual('@eciperay/client');
      return actual.revertVersionScalar(parent, field);
    });
    const parentVersion = makeRecipeVersionDetail({
      description: null,
      prepTimeMin: null,
      cookTimeMin: null,
      totalTimeMin: null,
      imageUrl: 'https://example.com/parent.jpg',
      sourceUrl: 'https://example.com/source',
    });
    const {getByText, getByLabelText, getAllByText} = await renderForm(
      <RecipeForm
        initial={{
          ...recipeVersionDetailToInput(parentVersion),
          title: 'Changed title',
          description: 'Changed description',
          servings: 8,
          prepTimeMin: 15,
          cookTimeMin: 30,
          totalTimeMin: null,
          imageUrl: 'https://example.com/changed.jpg',
          sourceUrl: 'https://example.com/changed',
        }}
        parentVersion={parentVersion}
        submitLabel="Save"
        onSubmit={mockOnSubmit()}
      />,
    );

    await fireEvent.press(getByText('Revert to: Test Recipe'));
    expect(getByLabelText('Title')).toHaveProp('value', '');
    await fireEvent.press(getByText('Revert to: 4'));
    expect(getByLabelText('Servings')).toHaveProp('value', '1');
    await fireEvent.press(getByText('Revert to: (empty)'));
    await fireEvent.press(getByText('Revert to: parent.jpg'));
    await fireEvent.press(getByText('Revert to: https://example.com/source'));
    await fireEvent.press(getAllByText('Revert to: (none)')[0]);
    expect(getByLabelText('Prep (min)')).toHaveProp('value', '');
    await fireEvent.press(getAllByText('Revert to: (none)')[0]);
    expect(getByLabelText('Cook (min)')).toHaveProp('value', '');
  });

  test('reverts null cook time to an empty field', async () => {
    const parentVersion = makeRecipeVersionDetail({
      prepTimeMin: 10,
      cookTimeMin: null,
      totalTimeMin: null,
    });
    const {getByText, getByLabelText} = await renderForm(
      <RecipeForm
        initial={{
          ...recipeVersionDetailToInput(parentVersion),
          cookTimeMin: 30,
          totalTimeMin: null,
        }}
        parentVersion={parentVersion}
        submitLabel="Save"
        onSubmit={mockOnSubmit()}
      />,
    );
    await fireEvent.press(getByText('Revert to: (none)'));
    expect(getByLabelText('Cook (min)')).toHaveProp('value', '');
  });

  test('edits, adds, removes and saves tips (#635)', async () => {
    const onSubmit = mockOnSubmit();
    const {getByLabelText, getByText} = await renderForm(
      <RecipeForm
        initial={recipeVersionDetailToInput(
          makeRecipeVersionDetail({tips: ['First tip', 'Second tip']}),
        )}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    expect(getByLabelText('Tip 1')).toHaveProp('value', 'First tip');
    expect(getByLabelText('Tip 2')).toHaveProp('value', 'Second tip');
    await fireEvent.changeText(
      getByLabelText('Tip 1'),
      '  First tip edited  ',
    );
    await fireEvent.press(getByLabelText('Add tip'));
    await fireEvent.changeText(getByLabelText('Tip 3'), 'Third tip');
    await fireEvent.press(getByLabelText('Remove tip 2'));
    await fireEvent.press(getByText('Save'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          tips: ['First tip edited', 'Third tip'],
        }),
        undefined,
      );
    });
  });

  test('adds a first tip to a tipless version (#635)', async () => {
    const onSubmit = mockOnSubmit();
    const {getByLabelText, getByText, findByText} = await renderForm(
      <RecipeForm
        initial={recipeVersionDetailToInput(makeRecipeVersionDetail())}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    expect(await findByText('No tips yet')).toBeTruthy();
    await fireEvent.press(getByLabelText('Add tip'));
    await fireEvent.changeText(getByLabelText('Tip 1'), 'Rest the meat');
    await fireEvent.press(getByText('Save'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({tips: ['Rest the meat']}),
        undefined,
      );
    });
  });
});

// ---------------------------------------------------------------------------
// #787 Tranche B: coverage for the RecipeForm areas the original suite never
// reached — the camera/library picker guards and error mapping, the pending
// image + crop modals (incl. PanResponder handlers and nudge buttons), the
// ingredient-linking section / walk-through modal / AI proposal flow,
// content-locked rendering, the tags queryFn, and empty parent summaries.
// ---------------------------------------------------------------------------

const pickedAsset = {
  uri: 'file://recipe.png',
  base64: btoa('pixels'),
  type: 'image/png',
  fileSize: 6,
  width: 1200,
  height: 900,
};

describe('RecipeForm (#787 tranche B)', () => {
  const {launchImageLibrary, launchCamera} = require('react-native-image-picker');

  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      session: {user: {id: 'user-1'}},
      isLoading: false,
    });
    mockListTags.mockResolvedValue([]);
    mockUploadRecipeImageFromBase64.mockReset();
    mockUploadRecipeImageFromBase64.mockResolvedValue(
      'https://cdn.example/recipe.png',
    );
    mockConfirmLibrary.mockReset();
    mockConfirmLibrary.mockResolvedValue(true);
    mockCameraPermission.mockReset();
    mockCameraPermission.mockResolvedValue(true);
    launchImageLibrary.mockReset();
    launchCamera.mockReset();
    mockLinkIngredients.mockReset();
    mockManipulate.mockReset();
    mockManipulate.mockResolvedValue({
      uri: 'file://cropped.png',
      base64: btoa('cropped'),
      width: 1200,
      height: 900,
    });
  });


  // Dismiss the open DS Dialog through its onOpenChange(false) —
  // the hardware-back / Escape path: the DS views map dismissal to
  // their discard / cancel / done intents (and the crop view
  // swallows it while a crop is busy). RNTL v14 queries reach only
  // host elements and the Dialog's props live on composite fibers,
  // so the walk goes through the root fiber tree (the test
  // renderer's unstable_fiber escape hatch) to the outermost open
  // Dialog — the DS Dialog itself.
  type DialogFiber = {
    memoizedProps: Record<string, unknown>;
    child: DialogFiber | null;
    sibling: DialogFiber | null;
  };
  const dismissDialog = async (utils: {
    root: {unstable_fiber: unknown} | null;
  }) => {
    const found: {props: Record<string, unknown> | null} = {props: null};
    const visit = (fiber: DialogFiber | null) => {
      if (!fiber || found.props) {
        return;
      }
      const props = fiber.memoizedProps ?? {};
      if (props.open === true && typeof props.onOpenChange === 'function') {
        found.props = props;
        return;
      }
      visit(fiber.child);
      visit(fiber.sibling);
    };
    visit(utils.root?.unstable_fiber as DialogFiber | null);
    if (!found.props) {
      throw new Error('No open Dialog found');
    }
    const onOpenChange = found.props.onOpenChange as (
      open: boolean,
    ) => void;
    await act(async () => {
      onOpenChange(false);
    });
  };

  const pickImage = async (utils: {getByText: (t: string) => unknown}) => {
    launchImageLibrary.mockResolvedValue({assets: [pickedAsset]});
    await fireEvent.press(utils.getByText('Browse images') as never);
  };

  test('fetches tags through the component queryFn when not prefetched', async () => {
    mockListTags.mockResolvedValue([
      {id: 'tag-1', userId: null, name: 'Dinner', color: null, isPreset: false},
    ]);
    const {findByText} = await renderWithProviders(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
      makeQueryClient(),
    );
    await waitFor(() => {
      expect(mockListTags).toHaveBeenCalled();
    });
    expect(await findByText('Dinner')).toBeTruthy();
  });

  test('takes a photo with the camera and uses it', async () => {
    launchCamera.mockResolvedValue({assets: [pickedAsset]});
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Take photo'));
    await fireEvent.press(await utils.findByText('Use image'));
    await waitFor(() => {
      expect(mockUploadRecipeImageFromBase64).toHaveBeenCalledWith(
        expect.anything(),
        pickedAsset.base64,
        'image/png',
        expect.objectContaining({recipeId: 'recipe-uuid-1'}),
      );
    });
  });

  test('does not launch the camera when permission is denied', async () => {
    mockCameraPermission.mockResolvedValue(false);
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Take photo'));
    expect(launchCamera).not.toHaveBeenCalled();
    expect(utils.queryByText('Use image')).toBeNull();
  });

  test('does not launch the library when access is not confirmed', async () => {
    mockConfirmLibrary.mockResolvedValue(false);
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Browse images'));
    expect(launchImageLibrary).not.toHaveBeenCalled();
  });

  test('ignores a cancelled pick and a pick with no usable asset', async () => {
    launchImageLibrary.mockResolvedValueOnce({didCancel: true});
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Browse images'));
    expect(utils.queryByText('Use image')).toBeNull();
    launchImageLibrary.mockResolvedValueOnce({assets: []});
    await fireEvent.press(utils.getByText('Browse images'));
    expect(utils.queryByText('Use image')).toBeNull();
    launchImageLibrary.mockResolvedValueOnce({assets: [{type: 'image/png'}]});
    await fireEvent.press(utils.getByText('Browse images'));
    expect(utils.queryByText('Use image')).toBeNull();
  });

  test('maps picker error codes to catalog messages', async () => {
    launchImageLibrary.mockResolvedValueOnce({
      errorCode: 'camera_unavailable',
    });
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Browse images'));
    expect(
      await utils.findByText('Camera is unavailable on this device'),
    ).toBeTruthy();
    launchImageLibrary.mockResolvedValueOnce({errorCode: 'permission'});
    await fireEvent.press(utils.getByText('Browse images'));
    expect(await utils.findByText('Failed to read image')).toBeTruthy();
  });

  test('reports picker launch failures', async () => {
    launchImageLibrary.mockRejectedValueOnce(new Error('Picker exploded'));
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Browse images'));
    expect(await utils.findByText('Picker exploded')).toBeTruthy();
    launchImageLibrary.mockRejectedValueOnce('picker died');
    await fireEvent.press(utils.getByText('Browse images'));
    expect(await utils.findByText('Failed to read image')).toBeTruthy();
  });

  test('serializes picker launches while one is in flight (#446)', async () => {
    let resolveLaunch: (value: unknown) => void = () => {};
    launchImageLibrary.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveLaunch = resolve;
        }),
    );
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Browse images'));
    await fireEvent.press(utils.getByText('Browse images'));
    await fireEvent.press(utils.getByText('Take photo'));
    expect(launchImageLibrary).toHaveBeenCalledTimes(1);
    expect(launchCamera).not.toHaveBeenCalled();
    await act(async () => {
      resolveLaunch({didCancel: true});
    });
  });

  test('discards a pending selection via the dialog dismissal', async () => {
    const utils = await renderForm(
      <RecipeForm
        initial={{
          title: 'New Recipe',
          servings: 4,
          ingredients: [],
          instructions: [],
          tagIds: [],
        }}
        submitLabel="Create"
        onSubmit={jest.fn()}
      />,
    );
    await pickImage(utils);
    expect(await utils.findByText('Use image')).toBeTruthy();
    await dismissDialog(utils);
    await waitFor(() => {
      expect(utils.queryByText('Use image')).toBeNull();
    });
  });

  test('reports camera launch failures', async () => {
    launchCamera.mockRejectedValueOnce(new Error('Camera exploded'));
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Take photo'));
    expect(await utils.findByText('Camera exploded')).toBeTruthy();
  });

  test('crop pan responder guards: should-set callbacks and unarmed moves', async () => {
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await pickImage(utils);
    await fireEvent.press(await utils.findByText('Crop image'));
    const cropArea = utils.getByLabelText('Crop area');
    const touchEvent = (pageX: number, pageY: number) => ({
      touchHistory: {
        touchBank: [
          {
            touchActive: true,
            currentPageX: pageX,
            currentPageY: pageY,
            previousPageX: pageX,
            previousPageY: pageY,
            startPageX: pageX,
            startPageY: pageY,
            currentTimeStamp: 1,
            startTimeStamp: 0,
            previousTimeStamp: 0,
          },
        ],
        numberActiveTouches: 1,
        indexOfSingleActiveTouch: 0,
        mostRecentTimeStamp: 1,
      },
    });
    await act(async () => {
      expect(cropArea.props.onStartShouldSetResponder(touchEvent(0, 0))).toBe(
        true,
      );
      expect(cropArea.props.onMoveShouldSetResponder(touchEvent(0, 0))).toBe(
        true,
      );
      // Move with no drag armed: ignored.
      cropArea.props.onResponderMove(touchEvent(10, 10));
      // Drag armed but the frame has not been laid out yet: ignored.
      cropArea.props.onResponderGrant(touchEvent(100, 100));
      cropArea.props.onResponderMove(touchEvent(130, 115));
      cropArea.props.onResponderRelease(touchEvent(130, 115));
    });
    // The crop UI is still intact after the ignored gestures.
    expect(utils.getByText('Apply crop')).toBeTruthy();
  });

  test('hides the crop action when the picked asset has no dimensions', async () => {
    launchImageLibrary.mockResolvedValue({
      assets: [
        {
          uri: 'file://recipe.png',
          base64: btoa('pixels'),
          type: 'image/png',
          fileSize: 6,
        },
      ],
    });
    const utils = await renderForm(
      <RecipeForm
        initial={{
          title: 'New Recipe',
          servings: 4,
          ingredients: [],
          instructions: [],
          tagIds: [],
        }}
        submitLabel="Create"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Browse images'));
    expect(await utils.findByText('Use image')).toBeTruthy();
    expect(utils.queryByText('Crop image')).toBeNull();
    await fireEvent.press(utils.getByText('Use image'));
    await waitFor(() => {
      expect(utils.getByLabelText('Recipe preview')).toBeTruthy();
    });
  });

  test('crops a picked image: pan handlers, nudges, and apply', async () => {
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await pickImage(utils);
    await fireEvent.press(await utils.findByText('Crop image'));
    expect(
      await utils.findByText(/Drag the box to move it, drag its corner/),
    ).toBeTruthy();
    // Give the PanResponder callbacks a real frame size to scale against.
    const cropImage = utils.getByLabelText('Image to crop');
    await act(async () => {
      cropImage.parent?.props.onLayout({
        nativeEvent: {layout: {width: 600, height: 450}},
      });
    });
    // PanResponder derives the gesture deltas from the event's touch
    // history, so the synthetic events carry a one-touch bank.
    const touchEvent = (pageX: number, pageY: number) => ({
      touchHistory: {
        touchBank: [
          {
            touchActive: true,
            currentPageX: pageX,
            currentPageY: pageY,
            previousPageX: pageX,
            previousPageY: pageY,
            startPageX: pageX,
            startPageY: pageY,
            currentTimeStamp: 1,
            startTimeStamp: 0,
            previousTimeStamp: 0,
          },
        ],
        numberActiveTouches: 1,
        indexOfSingleActiveTouch: 0,
        mostRecentTimeStamp: 1,
      },
    });
    const cropArea = utils.getByLabelText('Crop area');
    await act(async () => {
      cropArea.props.onResponderGrant(touchEvent(100, 100));
      cropArea.props.onResponderMove(touchEvent(130, 115));
      cropArea.props.onResponderRelease(touchEvent(130, 115));
      cropArea.props.onResponderTerminate(touchEvent(130, 115));
    });
    const resizeHandle = utils.getByLabelText('Resize crop area handle');
    await act(async () => {
      resizeHandle.props.onResponderGrant(touchEvent(200, 200));
      resizeHandle.props.onResponderMove(touchEvent(180, 190));
      resizeHandle.props.onResponderRelease(touchEvent(180, 190));
    });
    for (const label of [
      'Move crop area left',
      'Move crop area right',
      'Move crop area up',
      'Move crop area down',
      'Grow crop area',
      'Shrink crop area',
    ]) {
      await fireEvent.press(utils.getByLabelText(label));
    }
    await fireEvent.press(utils.getByText('Apply crop'));
    await waitFor(() => {
      expect(mockManipulate).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(mockUploadRecipeImageFromBase64).toHaveBeenCalledWith(
        expect.anything(),
        btoa('cropped'),
        'image/png',
        expect.objectContaining({recipeId: 'recipe-uuid-1'}),
      );
    });
  });

  test('shows a crop error and cancelling the crop uses the original', async () => {
    mockManipulate.mockRejectedValueOnce(new Error('no crop'));
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await pickImage(utils);
    await fireEvent.press(await utils.findByText('Crop image'));
    await fireEvent.press(utils.getByText('Apply crop'));
    expect(
      await utils.findByText(
        'Failed to crop image — try again or cancel to use the original.',
      ),
    ).toBeTruthy();
    await fireEvent.press(utils.getByText('Cancel crop'));
    await waitFor(() => {
      expect(mockUploadRecipeImageFromBase64).toHaveBeenCalledWith(
        expect.anything(),
        pickedAsset.base64,
        'image/png',
        expect.objectContaining({recipeId: 'recipe-uuid-1'}),
      );
    });
  });

  test('crop dialog dismissal is guarded while a crop is in flight', async () => {
    let resolveCrop: (value: unknown) => void = () => {};
    mockManipulate.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveCrop = resolve;
        }),
    );
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await pickImage(utils);
    await fireEvent.press(await utils.findByText('Crop image'));
    await fireEvent.press(utils.getByText('Apply crop'));
    expect(await utils.findByText('Cropping…')).toBeTruthy();
    await dismissDialog(utils);
    // Mid-crop, the back press must not deliver the original asset.
    expect(mockUploadRecipeImageFromBase64).not.toHaveBeenCalled();
    await act(async () => {
      resolveCrop({
        uri: 'file://cropped.png',
        base64: btoa('cropped'),
        width: 1200,
        height: 900,
      });
    });
    await waitFor(() => {
      expect(mockUploadRecipeImageFromBase64).toHaveBeenCalled();
    });
  });

  test('crop dialog dismissal cancels to the original when idle', async () => {
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await pickImage(utils);
    await fireEvent.press(await utils.findByText('Crop image'));
    await dismissDialog(utils);
    await waitFor(() => {
      expect(mockUploadRecipeImageFromBase64).toHaveBeenCalledWith(
        expect.anything(),
        pickedAsset.base64,
        'image/png',
        expect.objectContaining({recipeId: 'recipe-uuid-1'}),
      );
    });
  });

  test('drops a cropped result with no uri instead of uploading it', async () => {
    mockManipulate.mockResolvedValueOnce({
      uri: '',
      base64: btoa('cropped'),
      width: 1200,
      height: 900,
    });
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await pickImage(utils);
    await fireEvent.press(await utils.findByText('Crop image'));
    await fireEvent.press(utils.getByText('Apply crop'));
    await waitFor(() => {
      expect(mockManipulate).toHaveBeenCalled();
    });
    // deliverAsset's uri guard swallows the unusable result: nothing
    // uploads and no preview replaces the form's image.
    expect(mockUploadRecipeImageFromBase64).not.toHaveBeenCalled();
  });

  test('crops a jpg asset using the jpeg source type', async () => {
    launchImageLibrary.mockResolvedValue({
      assets: [{...pickedAsset, type: 'image/jpg'}],
    });
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Browse images'));
    await fireEvent.press(await utils.findByText('Crop image'));
    await fireEvent.press(utils.getByText('Apply crop'));
    await waitFor(() => {
      expect(mockManipulate).toHaveBeenCalledWith(
        pickedAsset.uri,
        expect.anything(),
        expect.objectContaining({format: 'jpeg'}),
      );
    });
  });

  test('walks the ingredient-linking modal and saves the links', async () => {
    const onSubmit = mockOnSubmit();
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    expect(utils.getByText('Step 1: no ingredients linked')).toBeTruthy();
    expect(
      utils.getByText(/Not linked to any step: Flour, Salt/),
    ).toBeTruthy();
    await fireEvent.press(utils.getByText('Link ingredients'));
    expect(await utils.findByText('Step 1 of 2')).toBeTruthy();
    expect(utils.getByText('Mix dry ingredients')).toBeTruthy();
    await fireEvent.press(utils.getByText('Flour'));
    await fireEvent.press(utils.getByText('Next step'));
    expect(await utils.findByText('Step 2 of 2')).toBeTruthy();
    expect(utils.getByText('Bake at 350°F')).toBeTruthy();
    expect(utils.queryByText('Next step')).toBeNull();
    await fireEvent.press(utils.getByText('Previous step'));
    expect(await utils.findByText('Step 1 of 2')).toBeTruthy();
    await fireEvent.press(utils.getByText('Done'));
    await waitFor(() => {
      expect(utils.queryByText('Step 1 of 2')).toBeNull();
    });
    expect(utils.getByText('Step 1: Flour')).toBeTruthy();
    await fireEvent.press(utils.getByText('Save'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
    });
    const submitted = onSubmit.mock.calls[0][0];
    expect(submitted.instructions[0].ingredientReferences).toEqual(['i-1']);
  });

  test('linking dialog closes via dismissal and handles a textless step', async () => {
    const utils = await renderForm(
      <RecipeForm
        initial={{
          title: 'Blank steps',
          servings: 2,
          ingredients: [
            {
              sortOrder: 0,
              name: 'Flour',
              quantity: 1,
              unit: 'cup',
              notes: null,
              isOptional: false,
            },
          ],
          instructions: [{stepNumber: 1, body: ''}],
          tagIds: [],
        }}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Link ingredients'));
    expect(await utils.findByText('(This step has no text yet)')).toBeTruthy();
    await dismissDialog(utils);
    await waitFor(() => {
      expect(utils.queryByText('Step 1 of 1')).toBeNull();
    });
  });

  test('renders existing links and drops unknown or blank references', async () => {
    const detail = makeRecipeDetail({
      instructions: [
        {
          id: 'ins-1',
          recipeVersionId: 'version-uuid-1',
          stepNumber: 1,
          kind: 'step',
          title: null,
          body: 'Mix dry ingredients',
          estimatedDurationMin: null,
          ingredientReferences: ['i-1', 'ghost-id'],
        },
        {
          id: 'ins-2',
          recipeVersionId: 'version-uuid-1',
          stepNumber: 2,
          kind: 'step',
          title: null,
          body: 'Bake at 350°F',
          estimatedDurationMin: null,
          ingredientReferences: [],
        },
      ],
    });
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(detail)}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    expect(utils.getByText('Step 1: Flour')).toBeTruthy();
    expect(utils.getByText('Step 2: no ingredients linked')).toBeTruthy();
  });

  test('applies AI ingredient-link proposals', async () => {
    mockLinkIngredients.mockImplementation(
      async (_recipeId: string, input: {instructions: {id: string}[]; ingredients: {id: string}[]}) => ({
        links: [
          {
            instructionId: input.instructions[0].id,
            ingredientIds: [input.ingredients[0].id],
          },
        ],
      }),
    );
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Suggest links'));
    await waitFor(() => {
      expect(mockLinkIngredients).toHaveBeenCalledWith(
        'recipe-uuid-1',
        expect.objectContaining({
          ingredients: [
            {id: 'i-1', name: 'Flour'},
            {id: 'i-2', name: 'Salt'},
          ],
        }),
      );
    });
    expect(await utils.findByText('Step 1: Flour')).toBeTruthy();
  });

  test('shows the collective references the AI proposal resolved (#1081 tranche 2b)', async () => {
    mockLinkIngredients.mockImplementation(
      async (_recipeId: string, input: {instructions: {id: string}[]; ingredients: {id: string}[]}) => ({
        links: [
          {
            instructionId: input.instructions[0].id,
            ingredientIds: [input.ingredients[0].id, input.ingredients[1].id],
          },
        ],
        resolvedCollectives: [
          {
            instructionId: input.instructions[0].id,
            term: 'dry goods',
            ingredientIds: [input.ingredients[0].id, input.ingredients[1].id],
          },
        ],
      }),
    );
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Suggest links'));
    expect(
      await utils.findByText('Step 1: "dry goods" → Flour, Salt'),
    ).toBeTruthy();
    expect(utils.getByText('Resolved collective references')).toBeTruthy();
  });

  test('shows a reworded line only for resolved collectives that have one (#1081 final tranche)', async () => {
    mockLinkIngredients.mockImplementation(
      async (_recipeId: string, input: {instructions: {id: string}[]; ingredients: {id: string}[]}) => ({
        links: input.instructions.map(instruction => ({
          instructionId: instruction.id,
          ingredientIds: [
            input.ingredients[0].id,
            input.ingredients[1].id,
          ],
        })),
        resolvedCollectives: [
          {
            instructionId: input.instructions[0].id,
            term: 'dry goods',
            ingredientIds: [input.ingredients[0].id, input.ingredients[1].id],
          },
          {
            instructionId: input.instructions[1].id,
            term: 'seasonings',
            ingredientIds: [input.ingredients[0].id, input.ingredients[1].id],
          },
        ],
        // Only the first step carries a proposed rewording; the
        // second resolved collective renders without a reworded line.
        rewordedSteps: [
          {
            instructionId: input.instructions[0].id,
            text: 'Add the flour and salt.',
          },
        ],
      }),
    );
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Suggest links'));
    expect(
      await utils.findByText('Step 1: "dry goods" → Flour, Salt'),
    ).toBeTruthy();
    expect(
      utils.getByText('Step 1 reworded: Add the flour and salt.'),
    ).toBeTruthy();
    expect(
      await utils.findByText('Step 2: "seasonings" → Flour, Salt'),
    ).toBeTruthy();
    expect(utils.queryByText(/Step 2 reworded:/)).toBeNull();
  });

  test('shows the notice a matcher-only proposal carries (#1083)', async () => {
    mockLinkIngredients.mockImplementation(
      async (_recipeId: string, input: {instructions: {id: string}[]; ingredients: {id: string}[]}) => ({
        links: [
          {
            instructionId: input.instructions[0].id,
            ingredientIds: [input.ingredients[0].id],
          },
        ],
        source: 'matcher-only',
        notice:
          'AI linking was unavailable, so this proposal uses text matching only.',
      }),
    );
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Suggest links'));
    expect(
      await utils.findByText(
        'AI linking was unavailable, so this proposal uses text matching only.',
      ),
    ).toBeTruthy();
  });

  test('shows the repair summary when a proposal carries repairs (#1083)', async () => {
    mockLinkIngredients.mockImplementation(
      async (_recipeId: string, input: {instructions: {id: string}[]; ingredients: {id: string}[]}) => ({
        links: [
          {
            instructionId: input.instructions[0].id,
            ingredientIds: [input.ingredients[0].id],
          },
        ],
        repairs: {
          addedIngredients: [
            {id: 'repair-garlic', name: 'Garlic', aiAdded: true},
          ],
          addedSteps: [
            {id: 'repair-step', body: 'Mince the garlic.', aiAdded: true},
          ],
          source: 'ai',
        },
      }),
    );
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Suggest links'));
    expect(
      await utils.findByText(
        'Repair proposed: added 1 ingredient(s) and 1 step(s) — review them before saving.',
      ),
    ).toBeTruthy();
  });

  test('sends repair signals when a step mentions an unlisted ingredient (#1083)', async () => {
    mockLinkIngredients.mockResolvedValue({links: []});
    const base = makeRecipeDetail();
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(
          makeRecipeDetail({
            instructions: [
              {
                ...base.instructions[0]!,
                body: 'Fold in the vanilla extract.',
                ingredientReferences: [],
              },
              base.instructions[1]!,
            ],
          }),
        )}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Suggest links'));
    await waitFor(() => {
      expect(mockLinkIngredients).toHaveBeenCalledWith(
        'recipe-uuid-1',
        expect.objectContaining({
          repairSignals: [
            expect.objectContaining({kind: 'missing-ingredient'}),
          ],
        }),
      );
    });
  });

  test('shows the repair summary for a steps-only repair (#1083)', async () => {
    mockLinkIngredients.mockImplementation(
      async (_recipeId: string, input: {instructions: {id: string}[]; ingredients: {id: string}[]}) => ({
        links: [
          {
            instructionId: input.instructions[0].id,
            ingredientIds: [input.ingredients[0].id],
          },
        ],
        repairs: {
          addedIngredients: [],
          addedSteps: [
            {id: 'repair-step', body: 'Mince the garlic.', aiAdded: true},
          ],
          source: 'ai',
        },
      }),
    );
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Suggest links'));
    expect(
      await utils.findByText(
        'Repair proposed: added 0 ingredient(s) and 1 step(s) — review them before saving.',
      ),
    ).toBeTruthy();
  });

  test('shows no repair summary when a proposal carries empty repairs (#1083)', async () => {
    mockLinkIngredients.mockImplementation(
      async (_recipeId: string, input: {instructions: {id: string}[]; ingredients: {id: string}[]}) => ({
        links: [
          {
            instructionId: input.instructions[0].id,
            ingredientIds: [input.ingredients[0].id],
          },
        ],
        repairs: {addedIngredients: [], addedSteps: [], source: 'none'},
      }),
    );
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Suggest links'));
    expect(await utils.findByText('Step 1: Flour')).toBeTruthy();
    expect(utils.queryByText(/Repair proposed:/)).toBeNull();
  });

  test('shows the suggesting label while the AI proposal is in flight', async () => {
    let resolveProposal: (value: unknown) => void = () => {};
    mockLinkIngredients.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveProposal = resolve;
        }),
    );
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Suggest links'));
    expect(await utils.findByText('Suggesting links…')).toBeTruthy();
    await act(async () => {
      resolveProposal({links: []});
    });
  });

  test('reports AI linking errors, generic and specific', async () => {
    mockLinkIngredients.mockRejectedValueOnce(new Error('AI link failed'));
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Suggest links'));
    expect(await utils.findByText('AI link failed')).toBeTruthy();
    mockLinkIngredients.mockRejectedValueOnce('offline');
    await fireEvent.press(utils.getByText('Suggest links'));
    expect(
      await utils.findByText('Failed to suggest ingredient links'),
    ).toBeTruthy();
  });

  test('requires content before suggesting AI links', async () => {
    const utils = await renderForm(
      <RecipeForm
        initial={{
          title: 'Empty',
          servings: 1,
          ingredients: [],
          instructions: [],
          tagIds: [],
        }}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Suggest links'));
    expect(
      await utils.findByText(
        'Add ingredient names and step text before suggesting links.',
      ),
    ).toBeTruthy();
    expect(mockLinkIngredients).not.toHaveBeenCalled();
  });

  test('shows linking and tips editors and submits the tips (#1106)', async () => {
    const onSubmit = mockOnSubmit();
    const initial = recipeVersionDetailToInput(
      makeRecipeVersionDetail({tips: ['A tip']}),
    );
    const utils = await renderForm(
      <RecipeForm initial={initial} submitLabel="Save" onSubmit={onSubmit} />,
    );
    expect(utils.queryByText('Ingredient links')).not.toBeNull();
    expect(utils.queryByText('Tips')).not.toBeNull();
    expect(utils.queryByText(/locked on the active version/)).toBeNull();
    await fireEvent.press(utils.getByText('Save'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({tips: ['A tip']}),
        undefined,
      );
    });
  });

  test('a form whose initial carries no tips submits an empty tips list', async () => {
    const onSubmit = mockOnSubmit();
    const initial = {
      ...recipeVersionDetailToInput(makeRecipeVersionDetail({})),
      tips: undefined,
    };
    const utils = await renderForm(
      <RecipeForm initial={initial} submitLabel="Save" onSubmit={onSubmit} />,
    );
    await fireEvent.press(utils.getByText('Save'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({tips: []}),
        undefined,
      );
    });
  });

  test('offers no add action once the tip cap is reached (#813)', async () => {
    const utils = await renderForm(
      <RecipeForm
        initial={recipeVersionDetailToInput(
          makeRecipeVersionDetail({
            tips: Array.from({length: 10}, (_, i) => `Tip text ${i + 1}`),
          }),
        )}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    expect(utils.getByLabelText('Tip 10')).toHaveProp(
      'value',
      'Tip text 10',
    );
    expect(utils.queryByLabelText('Add tip')).toBeNull();
  });

  test('summarizes a parent with no ingredients or steps', async () => {
    const parentVersion = makeRecipeVersionDetail({
      ingredients: [],
      instructions: [],
    });
    const initial = {
      ...recipeVersionDetailToInput(parentVersion),
      ingredients: [
        {
          sortOrder: 0,
          name: 'New flour',
          quantity: 1,
          unit: 'cup',
          notes: null,
          isOptional: false,
        },
      ],
      instructions: [{stepNumber: 1, body: 'New step'}],
    };
    const utils = await renderForm(
      <RecipeForm
        initial={initial}
        parentVersion={parentVersion}
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    expect(
      utils.getByText(/Ingredients changed from parent version \(Parent had no ingredients\)/),
    ).toBeTruthy();
    expect(
      utils.getByText(/Instructions changed from parent version \(Parent had no steps\)/),
    ).toBeTruthy();
  });

  test('crops a picked asset that carries no type, defaulting to jpeg (#787 tranche C)', async () => {
    launchImageLibrary.mockResolvedValue({
      assets: [{...pickedAsset, type: undefined}],
    });
    const utils = await renderForm(
      <RecipeForm
        initial={recipeDetailToInput(makeRecipeDetail())}
        recipeId="recipe-uuid-1"
        submitLabel="Save"
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(utils.getByText('Browse images'));
    await fireEvent.press(await utils.findByText('Crop image'));
    await fireEvent.press(utils.getByText('Apply crop'));
    await waitFor(() => {
      expect(mockUploadRecipeImageFromBase64).toHaveBeenCalledWith(
        expect.anything(),
        btoa('cropped'),
        'image/jpeg',
        expect.objectContaining({recipeId: 'recipe-uuid-1'}),
      );
    });
  });
});
