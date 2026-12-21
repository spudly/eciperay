import {fireEvent, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {vi} from 'vitest';
import {
  recipeDetailToInput,
  recipeVersionDetailToInput,
  uploadRecipeImage,
  validateRecipeImageFile,
  type RecipeFormInitial,
} from '@eciperay/client';
import type {RecipeInput, RecipeVersionDetail} from '@eciperay/types';

import {eciperay} from '../lib/api.js';
import {cropImageFile} from '../lib/recipeImageCrop.js';
import {
  makeRecipeDetail,
  makeRecipeVersionDetail,
} from '../test/fixtures/recipe.js';
import {renderWithProviders} from '../test/testUtils.js';

import {RecipeFormHost} from './RecipeFormHost.js';

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {
    ...actual,
    uploadRecipeImage: vi.fn(),
    validateRecipeImageFile: vi.fn(actual.validateRecipeImageFile),
  };
});

vi.mock('../lib/recipeImageCrop.js', async importOriginal => {
  const actual =
    await importOriginal<typeof import('../lib/recipeImageCrop.js')>();
  return {...actual, cropImageFile: vi.fn()};
});

const uploadRecipeImageMock = vi.mocked(uploadRecipeImage);
const validateRecipeImageFileMock = vi.mocked(validateRecipeImageFile);
const cropImageFileMock = vi.mocked(cropImageFile);

type SubmitFn = (
  input: RecipeInput,
  pendingImage?: File,
) => Promise<void>;

type FormOptions = {
  initial?: RecipeFormInitial;
  recipeId?: string;
  parentVersion?: RecipeVersionDetail;
  onSubmit?: SubmitFn;
  withAuth?: boolean;
};

const renderForm = async (options: FormOptions = {}) => {
  const onSubmit: SubmitFn =
    options.onSubmit ?? vi.fn().mockResolvedValue(undefined);
  const initial =
    options.initial ?? recipeDetailToInput(makeRecipeDetail());
  const utils = await renderWithProviders(
    <RecipeFormHost
      initial={initial}
      recipeId={options.recipeId}
      parentVersion={options.parentVersion}
      submitLabel="Save Recipe"
      onSubmit={onSubmit}
    />,
    {withAuth: options.withAuth ?? true},
  );
  return {onSubmit, initial, ...utils};
};

const pngFile = (name = 'photo.png') =>
  new File(['png-bytes'], name, {type: 'image/png'});

const pickImage = (container: HTMLElement, file: File) => {
  const input = container.querySelector<HTMLInputElement>(
    '#recipe-image-upload',
  );
  if (!input) {
    throw new Error('browse input missing');
  }
  fireEvent.change(input, {target: {files: [file]}});
};

describe('RecipeFormHost (#798 tranche A)', () => {
  describe('field editing and submit', () => {
    test('submits the edited metadata as a RecipeInput', async () => {
      const {onSubmit} = await renderForm();
      await userEvent.clear(screen.getByLabelText('Title'));
      await userEvent.type(screen.getByLabelText('Title'), 'New Title');
      await userEvent.clear(screen.getByLabelText('Servings'));
      await userEvent.type(screen.getByLabelText('Servings'), '6');
      await userEvent.clear(screen.getByLabelText('Prep (min)'));
      await userEvent.type(screen.getByLabelText('Prep (min)'), '20');
      await userEvent.clear(screen.getByLabelText('Cook (min)'));
      await userEvent.clear(screen.getByLabelText('Source URL'));
      await userEvent.type(
        screen.getByLabelText('Source URL'),
        'https://x.co/r',
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      const input = vi.mocked(onSubmit).mock.calls[0]![0];
      expect(input.title).toBe('New Title');
      expect(input.servings).toBe(6);
      expect(input.prepTimeMin).toBe(20);
      expect(input.cookTimeMin).toBeNull();
      expect(input.sourceUrl).toBe('https://x.co/r');
      expect(input.tagIds).toEqual(['tag-1']);
    });

    test('submits the edited rows as a RecipeInput', async () => {
      const {onSubmit} = await renderForm();
      await userEvent.clear(screen.getByLabelText('Description'));
      await userEvent.type(
        screen.getByLabelText('Description'),
        'New desc',
      );
      await userEvent.clear(
        screen.getByLabelText('Ingredient 1 quantity'),
      );
      await userEvent.type(
        screen.getByLabelText('Ingredient 1 quantity'),
        '2.5',
      );
      // Set the unit before clearing it: clearing an already-empty
      // unit fires no change event.
      await userEvent.type(
        screen.getByLabelText('Ingredient 2 unit'),
        'tsp',
      );
      await userEvent.clear(screen.getByLabelText('Ingredient 2 unit'));
      await userEvent.clear(screen.getByLabelText('Step 1'));
      await userEvent.type(screen.getByLabelText('Step 1'), 'Mix well');
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      const input = vi.mocked(onSubmit).mock.calls[0]![0];
      expect(input.description).toBe('New desc');
      expect(input.ingredients[0]?.quantity).toBe(2.5);
      expect(input.ingredients[1]?.unit).toBeNull();
      expect(input.instructions[0]?.body).toBe('Mix well');
    });

    test('blocks submit and explains when the title is blank', async () => {
      const {onSubmit} = await renderForm();
      await userEvent.clear(screen.getByLabelText('Title'));
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      expect(
        await screen.findByText(
          'Title is required, and servings must be a positive whole number.',
        ),
      ).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    test('blocks submit when servings is not a positive whole number', async () => {
      const {onSubmit} = await renderForm();
      await userEvent.clear(screen.getByLabelText('Servings'));
      await userEvent.type(screen.getByLabelText('Servings'), '0');
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      expect(
        await screen.findByText(
          'Title is required, and servings must be a positive whole number.',
        ),
      ).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    test('blocks submit when a time is not a whole number of minutes', async () => {
      const {onSubmit} = await renderForm();
      await userEvent.clear(screen.getByLabelText('Prep (min)'));
      await userEvent.type(screen.getByLabelText('Prep (min)'), 'abc');
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      expect(
        await screen.findByText(
          'Prep and cook times must be whole minutes, 0 or more.',
        ),
      ).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    test('shows the server error when saving fails', async () => {
      const onSubmit = vi
        .fn()
        .mockRejectedValue(new Error('Save exploded'));
      await renderForm({onSubmit});
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      expect(await screen.findByText('Save exploded')).toBeInTheDocument();
    });

    test('shows the fallback error when saving fails with a non-Error', async () => {
      const onSubmit = vi.fn().mockRejectedValue('nope');
      await renderForm({onSubmit});
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      expect(await screen.findByText('Failed to save')).toBeInTheDocument();
    });

    test('adds and removes ingredient and instruction rows', async () => {
      const {onSubmit} = await renderForm();
      await userEvent.click(
        screen.getByRole('button', {name: 'Add ingredient'}),
      );
      expect(screen.getByLabelText('Ingredient 3 name')).toBeInTheDocument();
      await userEvent.type(
        screen.getByLabelText('Ingredient 3 name'),
        'Butter',
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Remove ingredient 3'}),
      );
      expect(
        screen.queryByLabelText('Ingredient 3 name'),
      ).not.toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Add instruction'}),
      );
      expect(screen.getByLabelText('Step 3')).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Remove step 3'}),
      );
      expect(screen.queryByLabelText('Step 3')).not.toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      const input = vi.mocked(onSubmit).mock.calls[0]![0];
      expect(input.ingredients).toHaveLength(2);
      expect(input.instructions).toHaveLength(2);
    });

    test('renders section/group headings and step titles, and adds heading rows (#896)', async () => {
      const base = makeRecipeDetail();
      const {onSubmit} = await renderForm({
        initial: recipeDetailToInput({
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
        }),
      });
      expect(screen.getByDisplayValue('For the crust')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Dry goods')).toBeInTheDocument();
      const titleField = screen.getByDisplayValue('Make the dough');
      await userEvent.clear(titleField);
      await userEvent.type(titleField, 'Make the dough well');
      await userEvent.click(
        screen.getByRole('button', {name: 'Add ingredient heading'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Add instruction heading'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      const input = vi.mocked(onSubmit).mock.calls[0]![0];
      expect(
        input.instructions.filter(row => row.kind === 'heading'),
      ).toHaveLength(2);
      expect(
        input.instructions.find(row => row.title === 'Make the dough well'),
      ).toBeTruthy();
      expect(
        input.ingredients.filter(row => row.kind === 'heading'),
      ).toHaveLength(2);
    });

    test('renders a component recipe row as a plain ingredient row and preserves its reference on submit (#1063)', async () => {
      const base = makeRecipeDetail();
      const {onSubmit} = await renderForm({
        initial: recipeDetailToInput({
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
        }),
      });
      // The DS-boundary mapping crosses a 'recipe' row as an
      // 'ingredient' row, so it renders the editable quantity/name
      // fields a plain ingredient row gets (a heading row renders
      // its name only).
      expect(screen.getByLabelText('Ingredient 1 name')).toHaveValue(
        'Pizza dough',
      );
      expect(screen.getByLabelText('Ingredient 1 quantity')).toHaveValue(
        '1',
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      // The host's own form state keeps the original kind and the
      // component reference, so an unrelated edit never drops them.
      const input = vi.mocked(onSubmit).mock.calls[0]![0];
      expect(input.ingredients[0]).toMatchObject({
        kind: 'recipe',
        componentRecipeId: 'recipe-dough',
      });
    });

    test('toggles tag selection', async () => {
      const {onSubmit} = await renderForm();
      await userEvent.click(screen.getByRole('button', {name: 'Dinner'}));
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![0].tagIds).toEqual([]);
    });

    test('keeps the form rendered when the tags lookup fails', async () => {
      // React logs the boundary-caught error; the repo's test setup
      // fails on console.error, so suppress it for this test.
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => undefined);
      const spy = vi
        .spyOn(eciperay.tags, 'list')
        .mockRejectedValue(new Error('tags unavailable'));
      try {
        await renderForm();
        // The old query left the tag options empty on failure and
        // rendered no error UI; the suspense conversion's error
        // boundary fallback preserves that — the form stays, with
        // no tag options to toggle.
        expect(
          await screen.findByLabelText('Title'),
        ).toBeInTheDocument();
        expect(
          screen.queryByRole('button', {name: 'Dinner'}),
        ).not.toBeInTheDocument();
      } finally {
        spy.mockRestore();
        consoleError.mockRestore();
      }
    });
  });

  describe('image staging (no recipe yet)', () => {
    test('stages a browsed image and submits it as the pending image', async () => {
      const {container, onSubmit} = await renderForm();
      const file = pngFile();
      pickImage(container, file);
      expect(
        await screen.findByRole('button', {name: 'Use image'}),
      ).toBeInTheDocument();
      // The submit guard fires while the staged image is undecided.
      // The DS pending-image view is a modal dialog (#1056), so the
      // save button behind it is unreachable by pointer — fireEvent
      // dispatches the click anyway to exercise the host's guard.
      fireEvent.click(screen.getByRole('button', {name: 'Save Recipe'}));
      expect(
        await screen.findByText(
          'Use, crop, or discard the selected image before saving.',
        ),
      ).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
      await userEvent.click(
        screen.getByRole('button', {name: 'Use image'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![1]).toBe(file);
    });

    test('discards a staged image', async () => {
      const {container, onSubmit, unmount} = await renderForm();
      pickImage(container, pngFile());
      expect(
        await screen.findByRole('button', {name: 'Use image'}),
      ).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Discard selected image'}),
      );
      expect(
        screen.queryByRole('button', {name: 'Use image'}),
      ).not.toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![1]).toBeUndefined();
      // Unmounting with no pending selection exercises the cleanup
      // path with nothing left to revoke.
      unmount();
    });

    test('stages an image from the capture input', async () => {
      const {container} = await renderForm();
      const input = container.querySelector<HTMLInputElement>(
        '#recipe-image-capture',
      );
      if (!input) {
        throw new Error('capture input missing');
      }
      fireEvent.change(input, {target: {files: []}});
      expect(
        screen.queryByRole('button', {name: 'Use image'}),
      ).not.toBeInTheDocument();
      fireEvent.change(input, {target: {files: [pngFile('cam.png')]}});
      expect(
        await screen.findByRole('button', {name: 'Use image'}),
      ).toBeInTheDocument();
    });

    test('ignores a file change with no files', async () => {
      const {container} = await renderForm();
      const input = container.querySelector<HTMLInputElement>(
        '#recipe-image-upload',
      );
      if (!input) {
        throw new Error('browse input missing');
      }
      fireEvent.change(input, {target: {files: []}});
      expect(
        screen.queryByRole('button', {name: 'Use image'}),
      ).not.toBeInTheDocument();
    });

    test('removes the existing image', async () => {
      const initial = recipeDetailToInput(
        makeRecipeDetail({imageUrl: 'https://example.com/photo.jpg'}),
      );
      const {onSubmit} = await renderForm({initial});
      expect(
        await screen.findByRole('button', {name: 'Remove image'}),
      ).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Remove image'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![0].imageUrl).toBeNull();
    });

    test('stages an image pasted onto the form but not into a text field', async () => {
      await renderForm();
      fireEvent.paste(screen.getByLabelText('Title'), {
        clipboardData: {files: [pngFile('pasted.png')], items: []},
      });
      expect(
        screen.queryByRole('button', {name: 'Use image'}),
      ).not.toBeInTheDocument();
      fireEvent.paste(
        screen.getByRole('button', {name: 'Save Recipe'}),
        {
          clipboardData: {files: [pngFile('pasted.png')], items: []},
        },
      );
      expect(
        await screen.findByRole('button', {name: 'Use image'}),
      ).toBeInTheDocument();
    });

    test('stages an image dropped onto the form', async () => {
      await renderForm();
      fireEvent.dragOver(screen.getByRole('button', {name: 'Save Recipe'}));
      fireEvent.drop(screen.getByRole('button', {name: 'Save Recipe'}), {
        dataTransfer: {files: [pngFile('dropped.png')], types: ['Files']},
      });
      expect(
        await screen.findByRole('button', {name: 'Use image'}),
      ).toBeInTheDocument();
    });

    test('rejects a signed-out image pick', async () => {
      const {container} = await renderForm({withAuth: false});
      pickImage(container, pngFile());
      await userEvent.click(
        await screen.findByRole('button', {name: 'Use image'}),
      );
      expect(
        await screen.findByText('Sign in to upload images'),
      ).toBeInTheDocument();
    });

    test('rejects an unsupported image type', async () => {
      const {container} = await renderForm();
      pickImage(
        container,
        new File(['notes'], 'notes.txt', {type: 'text/plain'}),
      );
      await userEvent.click(
        await screen.findByRole('button', {name: 'Use image'}),
      );
      expect(
        await screen.findByText(
          'Please choose a JPEG, PNG, GIF, or WebP image',
        ),
      ).toBeInTheDocument();
    });

    test('shows the fallback when image validation throws a non-Error', async () => {
      validateRecipeImageFileMock.mockImplementationOnce(() => {
        throw 'weird';
      });
      const {container} = await renderForm();
      pickImage(container, pngFile());
      await userEvent.click(
        await screen.findByRole('button', {name: 'Use image'}),
      );
      expect(
        await screen.findByText('Failed to read image'),
      ).toBeInTheDocument();
    });
  });

  describe('image upload (existing recipe)', () => {
    test('uploads a picked image immediately and submits its URL', async () => {
      uploadRecipeImageMock.mockResolvedValue(
        'https://cdn.example.com/uploaded.jpg?v=1',
      );
      const {container, onSubmit} = await renderForm({
        recipeId: 'recipe-uuid-1',
      });
      pickImage(container, pngFile());
      await userEvent.click(
        await screen.findByRole('button', {name: 'Use image'}),
      );
      await waitFor(() => {
        expect(uploadRecipeImageMock).toHaveBeenCalledTimes(1);
      });
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![0].imageUrl).toBe(
        'https://cdn.example.com/uploaded.jpg',
      );
      expect(vi.mocked(onSubmit).mock.calls[0]![1]).toBeUndefined();
    });

    test('shows the upload error when the upload fails', async () => {
      uploadRecipeImageMock.mockRejectedValue(
        new Error('Upload failed hard'),
      );
      const {container} = await renderForm({recipeId: 'recipe-uuid-1'});
      pickImage(container, pngFile());
      await userEvent.click(
        await screen.findByRole('button', {name: 'Use image'}),
      );
      expect(
        await screen.findByText('Upload failed hard'),
      ).toBeInTheDocument();
    });

    test('shows the fallback when the upload fails with a non-Error', async () => {
      uploadRecipeImageMock.mockRejectedValue('nope');
      const {container} = await renderForm({recipeId: 'recipe-uuid-1'});
      pickImage(container, pngFile());
      await userEvent.click(
        await screen.findByRole('button', {name: 'Use image'}),
      );
      expect(
        await screen.findByText('Failed to upload image'),
      ).toBeInTheDocument();
    });
  });

  describe('crop dialog', () => {
    // stubDecodedImage's vi.stubGlobal must not leak into later
    // tests in this file: a leaked failing decoder would clear
    // every pending selection those tests stage.
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    // The DS pending / crop views render the preview image themselves
    // (#1056, adopted in #814), so the host learns the pending image's
    // natural size by decoding it with a programmatic Image; stub that
    // decoder with a fixed natural size (or a decode failure).
    const stubDecodedImage = (
      naturalWidth: number,
      naturalHeight: number,
      fails = false,
    ) => {
      class StubImage {
        naturalWidth = naturalWidth;
        naturalHeight = naturalHeight;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) {
          queueMicrotask(() => {
            if (fails) {
              this.onerror?.();
            } else {
              this.onload?.();
            }
          });
        }
      }
      vi.stubGlobal('Image', StubImage);
    };

    const openCrop = async (container: HTMLElement) => {
      stubDecodedImage(2000, 1000);
      pickImage(container, pngFile());
      // Crop is offered only once the selection has decoded.
      await userEvent.click(
        await screen.findByRole('button', {name: 'Crop image'}),
      );
      expect(
        await screen.findByRole('button', {name: 'Apply crop'}),
      ).toBeInTheDocument();
    };

    test('crops with the move / grow buttons and applies the cropped file', async () => {
      const cropped = pngFile('cropped.png');
      cropImageFileMock.mockResolvedValue(cropped);
      const {container, onSubmit} = await renderForm();
      await openCrop(container);
      await userEvent.click(
        screen.getByRole('button', {name: 'Move crop area right'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Grow crop area'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Apply crop'}),
      );
      await waitFor(() => {
        expect(cropImageFileMock).toHaveBeenCalledTimes(1);
      });
      // The nudge moved the rect 5% of the image width right and the
      // grow step enlarged it from its default size.
      const rect = cropImageFileMock.mock.calls[0]![1];
      expect(rect.x).toBeGreaterThan(0);
      expect(
        screen.queryByRole('button', {name: 'Apply crop'}),
      ).not.toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![1]).toBe(cropped);
    });

    test('moves the crop area left, up, and down and shrinks it', async () => {
      const cropped = pngFile('cropped.png');
      cropImageFileMock.mockResolvedValue(cropped);
      const {container, onSubmit} = await renderForm();
      await openCrop(container);
      // Move right and down first so the left / up moves have
      // somewhere to go (the rect is clamped to the image bounds).
      await userEvent.click(
        screen.getByRole('button', {name: 'Move crop area right'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Move crop area down'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Move crop area left'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Move crop area up'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Shrink crop area'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Apply crop'}),
      );
      await waitFor(() => {
        expect(cropImageFileMock).toHaveBeenCalledTimes(1);
      });
      const rect = cropImageFileMock.mock.calls[0]![1];
      // The shrink step made the rect smaller than the decoded
      // image (2000 x 1000) in both dimensions.
      expect(rect.width).toBeLessThan(2000);
      expect(rect.height).toBeLessThan(1000);
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![1]).toBe(cropped);
    });

    test('offers no crop for a selection that decodes with a zero dimension', async () => {
      const {container} = await renderForm();
      stubDecodedImage(2000, 0);
      pickImage(container, pngFile());
      // The selection stays pending (it is not cleared like an
      // undecodable one), but with no real height there is no
      // natural size, so Crop is never offered.
      expect(
        await screen.findByRole('button', {name: 'Use image'}),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', {name: 'Crop image'}),
      ).not.toBeInTheDocument();
    });

    test('clamps the existing crop rect when the decode reports again', async () => {
      // A decoder that reports its load twice: the second report
      // lands after the first already set a crop rect, so the host
      // clamps that rect into the image bounds instead of minting
      // a default one.
      class DoubleReportImage {
        naturalWidth = 2000;
        naturalHeight = 1000;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) {
          queueMicrotask(() => {
            this.onload?.();
            this.onload?.();
          });
        }
      }
      vi.stubGlobal('Image', DoubleReportImage);
      const cropped = pngFile('cropped.png');
      cropImageFileMock.mockResolvedValue(cropped);
      const {container, onSubmit} = await renderForm();
      pickImage(container, pngFile());
      await userEvent.click(
        await screen.findByRole('button', {name: 'Crop image'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Apply crop'}),
      );
      await waitFor(() => {
        expect(cropImageFileMock).toHaveBeenCalledTimes(1);
      });
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![1]).toBe(cropped);
    });

    test('cancels the crop, passing the original file through', async () => {
      const {container, onSubmit} = await renderForm();
      const file = pngFile();
      stubDecodedImage(2000, 1000);
      pickImage(container, file);
      await userEvent.click(
        await screen.findByRole('button', {name: 'Crop image'}),
      );
      await userEvent.click(
        await screen.findByRole('button', {name: 'Cancel crop'}),
      );
      expect(
        screen.queryByRole('button', {name: 'Apply crop'}),
      ).not.toBeInTheDocument();
      expect(cropImageFileMock).not.toHaveBeenCalled();
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![1]).toBe(file);
    });

    test('shows the crop error when cropping fails', async () => {
      cropImageFileMock.mockRejectedValue(new Error('Crop blew up'));
      const {container} = await renderForm();
      await openCrop(container);
      await userEvent.click(
        screen.getByRole('button', {name: 'Apply crop'}),
      );
      expect(await screen.findByText('Failed to crop image — try again or cancel to use the original.')).toBeInTheDocument();
    });

    test('shows the fallback when cropping fails with a non-Error', async () => {
      cropImageFileMock.mockRejectedValue('nope');
      const {container} = await renderForm();
      await openCrop(container);
      await userEvent.click(
        screen.getByRole('button', {name: 'Apply crop'}),
      );
      expect(
        await screen.findByText('Failed to crop image — try again or cancel to use the original.'),
      ).toBeInTheDocument();
    });

    test('clears an undecodable selection and explains via the image error', async () => {
      const {container} = await renderForm();
      stubDecodedImage(0, 0, true);
      pickImage(container, pngFile());
      expect(
        await screen.findByText(
          'That image could not be loaded — discard it and choose a different image.',
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', {name: 'Use image'}),
      ).not.toBeInTheDocument();
    });
  });

  describe('AI generation', () => {
    test('fills the description from the AI generator', async () => {
      await renderForm();
      await userEvent.click(
        screen.getByRole('button', {name: 'Generate description'}),
      );
      await waitFor(() => {
        expect(screen.getByLabelText('Description')).toHaveValue(
          'A delicious AI-generated description.',
        );
      });
    });

    test('shows the description generation error', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'generateDescription')
        .mockRejectedValue(new Error('Gen failed'));
      try {
        await renderForm();
        await userEvent.click(
          screen.getByRole('button', {
            name: 'Generate description',
          }),
        );
        expect(await screen.findByText('Gen failed')).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('shows the description fallback for a non-Error failure', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'generateDescription')
        .mockRejectedValue('nope');
      try {
        await renderForm();
        await userEvent.click(
          screen.getByRole('button', {
            name: 'Generate description',
          }),
        );
        expect(
          await screen.findByText('Failed to generate description'),
        ).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('requires sign-in to generate a description', async () => {
      await renderForm({withAuth: false});
      await userEvent.click(
        screen.getByRole('button', {name: 'Generate description'}),
      );
      expect(
        await screen.findByText('Sign in to generate descriptions'),
      ).toBeInTheDocument();
    });

    test('stages the AI-generated image as a pending file', async () => {
      const {onSubmit} = await renderForm();
      await userEvent.click(
        screen.getByRole('button', {name: 'Generate image'}),
      );
      // Generation feeds the pending flow directly: the section
      // preview replaces the generate actions once it lands.
      await waitFor(() => {
        expect(
          screen.getByRole('button', {name: 'Remove image'}),
        ).toBeInTheDocument();
      });
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      const pending = vi.mocked(onSubmit).mock.calls[0]![1];
      expect(pending?.name).toBe('recipe.png');
      expect(pending?.type).toBe('image/png');
    });

    test('names a generated JPEG with the jpg extension', async () => {
      const spy = vi.spyOn(eciperay.ai, 'generateImage').mockResolvedValue({
        imageBase64: 'aGVsbG8=',
        contentType: 'image/jpeg',
      });
      try {
        const {onSubmit} = await renderForm();
        await userEvent.click(
          screen.getByRole('button', {name: 'Generate image'}),
        );
        await waitFor(() => {
          expect(
            screen.getByRole('button', {name: 'Remove image'}),
          ).toBeInTheDocument();
        });
        await userEvent.click(
          screen.getByRole('button', {name: 'Save Recipe'}),
        );
        await waitFor(() => {
          expect(onSubmit).toHaveBeenCalledTimes(1);
        });
        expect(vi.mocked(onSubmit).mock.calls[0]![1]?.name).toBe(
          'recipe.jpg',
        );
      } finally {
        spy.mockRestore();
      }
    });

    test('shows the image generation error', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'generateImage')
        .mockRejectedValue(new Error('Image gen failed'));
      try {
        await renderForm();
        await userEvent.click(
          screen.getByRole('button', {name: 'Generate image'}),
        );
        expect(
          await screen.findByText('Image gen failed'),
        ).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('shows the image fallback for a non-Error failure', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'generateImage')
        .mockRejectedValue('nope');
      try {
        await renderForm();
        await userEvent.click(
          screen.getByRole('button', {name: 'Generate image'}),
        );
        expect(
          await screen.findByText('Failed to generate image'),
        ).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('requires sign-in to generate an image', async () => {
      await renderForm({withAuth: false});
      await userEvent.click(
        screen.getByRole('button', {name: 'Generate image'}),
      );
      expect(
        await screen.findByText('Sign in to generate images'),
      ).toBeInTheDocument();
    });
  });

  describe('tips', () => {
    const tipsInitial = () =>
      recipeVersionDetailToInput(
        makeRecipeVersionDetail({tips: ['Tip one', 'Tip two']}),
      );

    test('edits, adds, and removes tips', async () => {
      const {onSubmit} = await renderForm({initial: tipsInitial()});
      await userEvent.type(screen.getByLabelText('Tip 1'), '!');
      await userEvent.click(screen.getByRole('button', {name: 'Add tip'}));
      await userEvent.type(screen.getByLabelText('Tip 3'), 'Tip three');
      await userEvent.click(
        screen.getByRole('button', {name: 'Remove tip 2'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![0].tips).toEqual([
        'Tip one!',
        'Tip three',
      ]);
    });

    test('offers no add action at the 10-tip cap', async () => {
      const tenTips = recipeVersionDetailToInput(
        makeRecipeVersionDetail({
          tips: Array.from({length: 10}, (_, i) => `Tip ${i + 1}`),
        }),
      );
      await renderForm({initial: tenTips});
      expect(screen.getByLabelText('Tip 10')).toBeInTheDocument();
      expect(
        screen.queryByRole('button', {name: 'Add tip'}),
      ).not.toBeInTheDocument();
    });

    test('renders a drag handle per tip (reorder is drag-only in the DS editor, #1056)', async () => {
      await renderForm({initial: tipsInitial()});
      expect(
        screen.getByRole('button', {name: 'Reorder tip 1'}),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', {name: 'Reorder tip 2'}),
      ).toBeInTheDocument();
    });
  });

  describe('ingredient linking', () => {
    test('links ingredients to steps by hand', async () => {
      const {onSubmit} = await renderForm();
      await userEvent.click(
        screen.getByRole('button', {name: 'Link ingredients'}),
      );
      expect(
        await screen.findByText(/Not linked to any step: Flour, Salt\./),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole('checkbox', {name: 'Flour'}));
      await userEvent.click(
        screen.getByRole('button', {name: 'Next step'}),
      );
      await userEvent.click(screen.getByRole('checkbox', {name: 'Salt'}));
      await userEvent.click(screen.getByRole('button', {name: 'Done'}));
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      const input = vi.mocked(onSubmit).mock.calls[0]![0];
      expect(input.instructions[0]?.ingredientReferences).toEqual(['i-1']);
      expect(input.instructions[1]?.ingredientReferences).toEqual(['i-2']);
    });

    test('walks back with Previous step and shows textless steps', async () => {
      const base = recipeDetailToInput(makeRecipeDetail());
      const initial: RecipeFormInitial = {
        ...base,
        instructions: [
          {...base.instructions[0]!, body: 'Mix things'},
          {...base.instructions[1]!, body: ''},
        ],
      };
      await renderForm({initial});
      await userEvent.click(
        screen.getByRole('button', {name: 'Link ingredients'}),
      );
      await userEvent.click(
        await screen.findByRole('button', {name: 'Next step'}),
      );
      expect(
        await screen.findByText('(This step has no text yet)'),
      ).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Previous step'}),
      );
      expect(
        await screen.findByText('Step 1 of 2'),
      ).toBeInTheDocument();
    });

    test('disables linking when there is nothing to link', async () => {
      const base = recipeDetailToInput(makeRecipeDetail());
      const initial: RecipeFormInitial = {
        ...base,
        ingredients: [],
        instructions: [],
      };
      await renderForm({initial});
      expect(
        await screen.findByRole('button', {name: 'Link ingredients'}),
      ).toHaveProperty('disabled', true);
    });

    test('asks for content before suggesting AI links', async () => {
      await renderForm({recipeId: 'recipe-uuid-1'});
      await userEvent.clear(screen.getByLabelText('Ingredient 1 name'));
      await userEvent.clear(screen.getByLabelText('Ingredient 2 name'));
      await userEvent.click(
        screen.getByRole('button', {name: 'Suggest links'}),
      );
      expect(
        await screen.findByText(
          'Add ingredient names and step text before suggesting links.',
        ),
      ).toBeInTheDocument();
    });

    test('applies the AI link proposal', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'linkIngredients')
        .mockImplementation(async (_id, input) => ({
          links: [
            {
              instructionId: input.instructions[0]!.id,
              ingredientIds: [input.ingredients[0]!.id],
            },
          ],
          unreferencedIngredientIds: [input.ingredients[1]!.id],
        }));
      try {
        await renderForm({recipeId: 'recipe-uuid-1'});
        await userEvent.click(
          screen.getByRole('button', {name: 'Suggest links'}),
        );
        expect(
          await screen.findByText('Step 1: Flour'),
        ).toBeInTheDocument();
        expect(
          screen.getByText(/Not linked to any step: Salt\./),
        ).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('shows the collective references the AI proposal resolved (#1081 tranche 2b)', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'linkIngredients')
        .mockImplementation(async (_id, input) => ({
          links: [
            {
              instructionId: input.instructions[0]!.id,
              ingredientIds: [
                input.ingredients[0]!.id,
                input.ingredients[1]!.id,
              ],
            },
          ],
          unreferencedIngredientIds: [],
          resolvedCollectives: [
            {
              instructionId: input.instructions[0]!.id,
              term: 'dry goods',
              ingredientIds: [
                input.ingredients[0]!.id,
                input.ingredients[1]!.id,
              ],
            },
          ],
        }));
      try {
        await renderForm({recipeId: 'recipe-uuid-1'});
        await userEvent.click(
          screen.getByRole('button', {name: 'Suggest links'}),
        );
        expect(
          await screen.findByText('Step 1: "dry goods" → Flour, Salt'),
        ).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('shows the reworded step text the AI proposal carries (#1081 final tranche)', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'linkIngredients')
        .mockImplementation(async (_id, input) => ({
          links: [
            {
              instructionId: input.instructions[0]!.id,
              ingredientIds: [
                input.ingredients[0]!.id,
                input.ingredients[1]!.id,
              ],
            },
          ],
          unreferencedIngredientIds: [],
          resolvedCollectives: [
            {
              instructionId: input.instructions[0]!.id,
              term: 'dry goods',
              ingredientIds: [
                input.ingredients[0]!.id,
                input.ingredients[1]!.id,
              ],
            },
          ],
          rewordedSteps: [
            {
              instructionId: input.instructions[0]!.id,
              text: 'Mix the flour and salt together.',
            },
          ],
        }));
      try {
        await renderForm({recipeId: 'recipe-uuid-1'});
        await userEvent.click(
          screen.getByRole('button', {name: 'Suggest links'}),
        );
        // The row's <li> carries both lines (the resolution and,
        // after a <br/>, the reworded text), so match each line as
        // a substring of the item's combined text.
        expect(
          await screen.findByText(/Step 1: "dry goods" → Flour, Salt/),
        ).toBeInTheDocument();
        expect(
          screen.getByText(
            /Step 1 reworded: Mix the flour and salt together\./,
          ),
        ).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('applies a matcher-only proposal and shows its notice (#1077)', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'linkIngredients')
        .mockImplementation(async (_id, input) => ({
          links: [
            {
              instructionId: input.instructions[0]!.id,
              ingredientIds: [input.ingredients[0]!.id],
            },
          ],
          unreferencedIngredientIds: [input.ingredients[1]!.id],
          source: 'matcher-only' as const,
          notice:
            'AI linking was unavailable, so this proposal uses text matching only.',
        }));
      try {
        await renderForm({recipeId: 'recipe-uuid-1'});
        await userEvent.click(
          screen.getByRole('button', {name: 'Suggest links'}),
        );
        expect(
          await screen.findByText('Step 1: Flour'),
        ).toBeInTheDocument();
        expect(
          await screen.findByText(
            'AI linking was unavailable, so this proposal uses text matching only.',
          ),
        ).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('shows the repair summary when a proposal carries repairs (#1083)', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'linkIngredients')
        .mockImplementation(async (_id, input) => ({
          links: [
            {
              instructionId: input.instructions[0]!.id,
              ingredientIds: [input.ingredients[0]!.id],
            },
          ],
          unreferencedIngredientIds: [],
          repairs: {
            addedIngredients: [
              {id: 'repair-garlic', name: 'Garlic', aiAdded: true},
            ],
            addedSteps: [
              {id: 'repair-step', body: 'Mince the garlic.', aiAdded: true},
            ],
            source: 'ai' as const,
          },
        }));
      try {
        await renderForm({recipeId: 'recipe-uuid-1'});
        await userEvent.click(
          screen.getByRole('button', {name: 'Suggest links'}),
        );
        expect(
          await screen.findByText(
            'Repair proposed: added 1 ingredient(s) and 1 step(s) — review them before saving.',
          ),
        ).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('sends repair signals when a step mentions an unlisted ingredient (#1083)', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'linkIngredients')
        .mockResolvedValue({links: [], unreferencedIngredientIds: []});
      try {
        const base = makeRecipeDetail();
        await renderForm({
          recipeId: 'recipe-uuid-1',
          initial: recipeDetailToInput(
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
          ),
        });
        await userEvent.click(
          screen.getByRole('button', {name: 'Suggest links'}),
        );
        await waitFor(() => {
          expect(spy).toHaveBeenCalledWith(
            'recipe-uuid-1',
            expect.objectContaining({
              repairSignals: [
                expect.objectContaining({kind: 'missing-ingredient'}),
              ],
            }),
          );
        });
      } finally {
        spy.mockRestore();
      }
    });

    test('shows the repair summary for a steps-only repair (#1083)', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'linkIngredients')
        .mockImplementation(async (_id, input) => ({
          links: [
            {
              instructionId: input.instructions[0]!.id,
              ingredientIds: [input.ingredients[0]!.id],
            },
          ],
          unreferencedIngredientIds: [],
          repairs: {
            addedIngredients: [],
            addedSteps: [
              {id: 'repair-step', body: 'Mince the garlic.', aiAdded: true},
            ],
            source: 'ai' as const,
          },
        }));
      try {
        await renderForm({recipeId: 'recipe-uuid-1'});
        await userEvent.click(
          screen.getByRole('button', {name: 'Suggest links'}),
        );
        expect(
          await screen.findByText(
            'Repair proposed: added 0 ingredient(s) and 1 step(s) — review them before saving.',
          ),
        ).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('shows no repair summary when a proposal carries empty repairs (#1083)', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'linkIngredients')
        .mockImplementation(async (_id, input) => ({
          links: [
            {
              instructionId: input.instructions[0]!.id,
              ingredientIds: [input.ingredients[0]!.id],
            },
          ],
          unreferencedIngredientIds: [],
          repairs: {
            addedIngredients: [],
            addedSteps: [],
            source: 'none' as const,
          },
        }));
      try {
        await renderForm({recipeId: 'recipe-uuid-1'});
        await userEvent.click(
          screen.getByRole('button', {name: 'Suggest links'}),
        );
        expect(
          await screen.findByText('Step 1: Flour'),
        ).toBeInTheDocument();
        expect(screen.queryByText(/Repair proposed:/)).not.toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('shows the AI linking error', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'linkIngredients')
        .mockRejectedValue(new Error('Linker down'));
      try {
        await renderForm({recipeId: 'recipe-uuid-1'});
        await userEvent.click(
          screen.getByRole('button', {name: 'Suggest links'}),
        );
        expect(
          await screen.findByText('Linker down'),
        ).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });

    test('shows the AI linking fallback for a non-Error failure', async () => {
      const spy = vi
        .spyOn(eciperay.ai, 'linkIngredients')
        .mockRejectedValue('nope');
      try {
        await renderForm({recipeId: 'recipe-uuid-1'});
        await userEvent.click(
          screen.getByRole('button', {name: 'Suggest links'}),
        );
        expect(
          await screen.findByText('Failed to suggest ingredient links'),
        ).toBeInTheDocument();
      } finally {
        spy.mockRestore();
      }
    });
  });

  describe('parent version diffs', () => {
    const parentVersion = () =>
      makeRecipeVersionDetail({
        title: 'Parent Title',
        description: 'Parent desc',
        servings: 8,
        prepTimeMin: null,
        cookTimeMin: null,
        totalTimeMin: null,
        imageUrl: null,
        sourceUrl: null,
        tags: [],
        tips: [],
        ingredients: [makeRecipeVersionDetail().ingredients[0]!],
        instructions: [makeRecipeVersionDetail().instructions[0]!],
      });

    const childInitial = () =>
      recipeVersionDetailToInput(
        makeRecipeVersionDetail({
          imageUrl: 'https://example.com/photo.jpg',
          tips: ['Rest before slicing.'],
        }),
      );

    test('summarizes the parent lists in the diff rows', async () => {
      await renderForm({
        initial: childInitial(),
        parentVersion: parentVersion(),
      });
      expect(
        await screen.findByText(/Parent had 1 ingredients: Flour/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Parent had 1 steps:/),
      ).toBeInTheDocument();
    });

    test('reverts scalar fields to the parent values', async () => {
      const {onSubmit} = await renderForm({
        initial: childInitial(),
        parentVersion: parentVersion(),
      });
      // Each revert re-renders the diff rows, so always click the
      // first remaining revert until none are left. Scalar fields
      // use "Revert to: …" actions; the ingredient/instruction list
      // banners use a plain "Revert" button.
      let remaining = await screen.findAllByRole('button', {
        name: /Revert to:/,
      });
      expect(remaining.length).toBeGreaterThanOrEqual(6);
      for (let i = 0; i < 12 && remaining.length > 0; i += 1) {
        await userEvent.click(remaining[0]!);
        remaining = screen.queryAllByRole('button', {name: /Revert to:/});
      }
      expect(remaining).toHaveLength(0);
      let banners = screen.queryAllByRole('button', {name: 'Revert'});
      for (let i = 0; i < 4 && banners.length > 0; i += 1) {
        await userEvent.click(banners[0]!);
        banners = screen.queryAllByRole('button', {name: 'Revert'});
      }
      expect(banners).toHaveLength(0);
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      const input = vi.mocked(onSubmit).mock.calls[0]![0];
      expect(input.title).toBe('Parent Title');
      expect(input.description).toBe('Parent desc');
      expect(input.servings).toBe(8);
      expect(input.prepTimeMin).toBeNull();
      expect(input.cookTimeMin).toBeNull();
      expect(input.imageUrl).toBeNull();
      expect(input.sourceUrl).toBeNull();
      expect(input.tagIds).toEqual([]);
      // Tips have no parent-revert affordance; they stay as edited.
      expect(input.tips).toEqual(['Rest before slicing.']);
      expect(input.ingredients).toHaveLength(1);
      expect(input.instructions).toHaveLength(1);
    });
  });

  describe('coverage top-ups', () => {
    test('summarizes empty and overflowing parent lists', async () => {
      const emptyParent = makeRecipeVersionDetail({
        ingredients: [],
        instructions: [],
        tags: [],
      });
      const first = await renderForm({parentVersion: emptyParent});
      expect(
        await screen.findByText(/Parent had no ingredients/),
      ).toBeInTheDocument();
      expect(screen.getByText(/Parent had no steps/)).toBeInTheDocument();
      first.unmount();

      const base = makeRecipeVersionDetail();
      const manyParent = makeRecipeVersionDetail({
        ingredients: ['Flour', 'Salt', 'Sugar', 'Pepper'].map(
          (name, index) => ({
            ...base.ingredients[0]!,
            id: `pi-${index}`,
            name,
            sortOrder: index,
          }),
        ),
        instructions: ['First', 'Second', 'Third'].map((body, index) => ({
          ...base.instructions[0]!,
          id: `ps-${index}`,
          body,
          stepNumber: index + 1,
        })),
      });
      await renderForm({parentVersion: manyParent});
      expect(
        await screen.findByText(
          /Parent had 4 ingredients: Flour, Salt \(\+2 more\)/,
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Parent had 3 steps: First \(\+2 more\)/),
      ).toBeInTheDocument();
    });

    test('reverts to a null parent description and set parent times', async () => {
      const parent = makeRecipeVersionDetail({
        description: null,
        prepTimeMin: 25,
        cookTimeMin: 45,
        totalTimeMin: null,
      });
      const {onSubmit} = await renderForm({parentVersion: parent});
      let remaining = await screen.findAllByRole('button', {
        name: /Revert to:/,
      });
      for (let i = 0; i < 12 && remaining.length > 0; i += 1) {
        await userEvent.click(remaining[0]!);
        remaining = screen.queryAllByRole('button', {name: /Revert to:/});
      }
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      const input = vi.mocked(onSubmit).mock.calls[0]![0];
      expect(input.description).toBeNull();
      expect(input.prepTimeMin).toBe(25);
      expect(input.cookTimeMin).toBe(45);
    });

    test('removes an accepted pending image', async () => {
      const {container, onSubmit} = await renderForm();
      pickImage(container, pngFile());
      await userEvent.click(
        await screen.findByRole('button', {name: 'Use image'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Remove image'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      const call = vi.mocked(onSubmit).mock.calls[0]!;
      expect(call[0].imageUrl).toBeNull();
      expect(call[1]).toBeUndefined();
    });

    test('replaces the pending selection when another file is picked', async () => {
      const {container, onSubmit} = await renderForm();
      const first = pngFile('first.png');
      const second = pngFile('second.png');
      pickImage(container, first);
      expect(
        await screen.findByRole('button', {name: 'Use image'}),
      ).toBeInTheDocument();
      pickImage(container, second);
      await userEvent.click(
        screen.getByRole('button', {name: 'Use image'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![1]).toBe(second);
    });

    test('ignores a paste that carries no file', async () => {
      await renderForm();
      fireEvent.paste(screen.getByRole('button', {name: 'Save Recipe'}), {
        clipboardData: {files: [], items: []},
      });
      expect(
        screen.queryByRole('button', {name: 'Use image'}),
      ).not.toBeInTheDocument();
    });

    test('invokes the browse and capture pickers from the image actions', async () => {
      await renderForm();
      await userEvent.click(
        screen.getByRole('button', {name: 'Browse images'}),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Take photo'}),
      );
      expect(
        screen.getByRole('button', {name: 'Save Recipe'}),
      ).toBeInTheDocument();
    });

    test('sends null times when generating a description without times', async () => {
      const spy = vi.spyOn(eciperay.ai, 'generateDescription');
      try {
        await renderForm();
        await userEvent.clear(screen.getByLabelText('Prep (min)'));
        await userEvent.clear(screen.getByLabelText('Cook (min)'));
        await userEvent.click(
          screen.getByRole('button', {
            name: 'Generate description',
          }),
        );
        await waitFor(() => {
          expect(spy).toHaveBeenCalledTimes(1);
        });
        expect(spy.mock.calls[0]![0].prepTimeMin).toBeNull();
        expect(spy.mock.calls[0]![0].cookTimeMin).toBeNull();
      } finally {
        spy.mockRestore();
      }
    });

    test('sends a null total time when generating a description for a recipe without one (#899)', async () => {
      const spy = vi.spyOn(eciperay.ai, 'generateDescription');
      try {
        await renderForm({
          initial: recipeDetailToInput(
            makeRecipeDetail({totalTimeMin: null}),
          ),
        });
        await userEvent.click(
          screen.getByRole('button', {
            name: 'Generate description',
          }),
        );
        await waitFor(() => {
          expect(spy).toHaveBeenCalledTimes(1);
        });
        expect(spy.mock.calls[0]![0].totalTimeMin).toBeNull();
      } finally {
        spy.mockRestore();
      }
    });

    test('generates an image when the description is empty', async () => {
      const {onSubmit} = await renderForm();
      await userEvent.clear(screen.getByLabelText('Description'));
      await userEvent.click(
        screen.getByRole('button', {name: 'Generate image'}),
      );
      await waitFor(() => {
        expect(
          screen.getByRole('button', {name: 'Remove image'}),
        ).toBeInTheDocument();
      });
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![1]?.name).toBe(
        'recipe.png',
      );
    });
  });

  describe('content editing (#1106)', () => {
    test('submits edited ingredients alongside metadata', async () => {
      const initial = recipeDetailToInput(makeRecipeDetail());
      const {onSubmit} = await renderForm({initial});
      await userEvent.clear(screen.getByLabelText('Servings'));
      await userEvent.type(screen.getByLabelText('Servings'), '9');
      await userEvent.clear(screen.getByLabelText('Ingredient 1 name'));
      await userEvent.type(
        screen.getByLabelText('Ingredient 1 name'),
        'Almond flour',
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      const input = vi.mocked(onSubmit).mock.calls[0]![0];
      expect(input.servings).toBe(9);
      expect(input.title).toBe('Test Recipe');
      expect(input.ingredients.map(i => i.name)).toEqual([
        'Almond flour',
        'Salt',
      ]);
    });

    test('shows no locked banner and keeps the linking section visible', async () => {
      await renderForm();
      expect(
        screen.queryByText(/locked on the active version/),
      ).not.toBeInTheDocument();
      expect(screen.getByText('Ingredient links')).toBeInTheDocument();
    });

    test('submits empty tips when the initial carries none', async () => {
      const initial: RecipeFormInitial = {
        ...recipeDetailToInput(makeRecipeDetail()),
        tips: undefined,
      };
      const {onSubmit} = await renderForm({initial});
      await userEvent.click(
        screen.getByRole('button', {name: 'Save Recipe'}),
      );
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(vi.mocked(onSubmit).mock.calls[0]![0].tips).toEqual([]);
    });
  });
});
