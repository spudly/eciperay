import {fireEvent, screen} from '@testing-library/react';
import type {FC} from 'react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './feedbackFixtures.js';
import {RecipeFormPage, type RecipeFormPageProps} from './RecipeFormPage.js';
import {recipeFormFixture} from './recipeFormFixtures.js';
import {
  useCropStoryProps,
  useLinkingWalkthroughProps,
} from './recipeFormStoryHosts.js';

const noop = () => {
  /* noop */
};

function formProps(extra: Partial<RecipeFormPageProps> = {}): RecipeFormPageProps {
  const fixture = recipeFormFixture;
  return {
    title: fixture.title,
    onTitleChange: noop,
    description: fixture.description,
    onDescriptionChange: noop,
    servings: fixture.servings,
    onServingsChange: noop,
    prepTimeMin: fixture.prepTimeMin,
    onPrepTimeMinChange: noop,
    cookTimeMin: fixture.cookTimeMin,
    onCookTimeMinChange: noop,
    sourceUrl: fixture.sourceUrl,
    onSourceUrlChange: noop,
    tagOptions: fixture.tagOptions,
    tagIds: fixture.tagIds,
    onTagIdsChange: noop,
    submitLabel: 'Save Changes',
    onSubmit: noop,
    ...extra,
  };
}

const listProps: Partial<RecipeFormPageProps> = {
  ingredients: {
    rows: [{key: 'chicken', quantity: '1 1/2', unit: 'lb', name: 'Chicken breasts'}],
  },
  instructions: {
    rows: [{key: 'sear', body: 'Season the chicken and sear until golden.'}],
  },
  tips: {
    rows: [{key: 'rest', text: 'Let the chicken rest before slicing.'}],
  },
};

// Dedicated tests for the migrated RecipeFormPage host module (#1017, DS #1137;
// per DS #1103 the page has its own test file): the host module is the full
// inlined copy of the DS page, pinning the DS coverage —
// its contract test (RecipeFormPage.test.ts) and its manual test steps
// (RecipeFormPage.test.steps.md) — against the local implementation: the controlled
// scalar values with their wired labels, the tag Badges toggling through
// onTagIdsChange, submission through the bare onSubmit, the image / list / tips
// sections rendering from their data props, the content lock replacing the
// lists with its notice, the changed field's revert affordance, and the
// pending-image dialog rendering only while a selection is pending.

// The hosts' form state, diffing, and submission stay covered by web's
// RecipeFormHost test and native's RecipeForm test.
describe('RecipeFormPage', () => {
  test('renders the controlled values, labels, tag Badges, and submit label', async () => {
    await renderWithProviders(<RecipeFormPage {...formProps()} />);
    expect(screen.getByLabelText('Title')).toHaveValue(
      'Creamy Tuscan Garlic Chicken',
    );
    expect(screen.getByLabelText('Description')).toHaveValue(
      'A one-pan weeknight chicken in a garlic cream sauce with sun-dried tomatoes and spinach.',
    );
    expect(screen.getByLabelText('Servings')).toHaveValue('4');
    expect(screen.getByLabelText('Prep (min)')).toHaveValue('15');
    expect(screen.getByLabelText('Cook (min)')).toHaveValue('25');
    expect(screen.getByLabelText('Source URL')).toHaveValue(
      'example.com/recipes/tuscan-garlic-chicken',
    );
    expect(screen.getByRole('button', {name: 'Dinner'})).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Weeknight'})).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Save Changes'}),
    ).toBeInTheDocument();
    expect(screen.queryByText('Status')).toBeNull();
  });

  test('pressing a tag Badge toggles it through onTagIdsChange; submit reports through onSubmit', async () => {
    const onTagIdsChange = jest.fn();
    const onSubmit = jest.fn();
    await renderWithProviders(
      <RecipeFormPage {...formProps({onTagIdsChange, onSubmit})} />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Weeknight'}));
    expect(onTagIdsChange).toHaveBeenCalledWith([
      'dinner',
      'chicken',
      'one-pan',
      'weeknight',
    ]);
    fireEvent.click(screen.getByRole('button', {name: 'Dinner'}));
    expect(onTagIdsChange).toHaveBeenCalledWith(['chicken', 'one-pan']);
    fireEvent.click(screen.getByRole('button', {name: 'Save Changes'}));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test('the list and tips sections render from their data props; the lock replaces them', async () => {
    await renderWithProviders(<RecipeFormPage {...formProps(listProps)} />);
    expect(screen.getByDisplayValue('Chicken breasts')).toBeInTheDocument();
    expect(
      screen.getByDisplayValue('Season the chicken and sear until golden.'),
    ).toBeInTheDocument();
    expect(
      screen.getByDisplayValue('Let the chicken rest before slicing.'),
    ).toBeInTheDocument();
  });

  test('under contentLocked the lists do not render and the lock notice does', async () => {
    await renderWithProviders(
      <RecipeFormPage {...formProps({...listProps, contentLocked: true})} />,
    );
    expect(
      screen.getByText(/Ingredients and instructions are locked/),
    ).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Chicken breasts')).toBeNull();
    expect(
      screen.queryByDisplayValue('Season the chicken and sear until golden.'),
    ).toBeNull();
    // The scalar fields stay editable under the lock.
    expect(screen.getByLabelText('Title')).toHaveValue(
      'Creamy Tuscan Garlic Chicken',
    );
  });

  test('a changed field renders its revert affordance, which reports through onRevertField', async () => {
    const onRevertField = jest.fn();
    await renderWithProviders(
      <RecipeFormPage
        {...formProps({
          changedFields: ['title'],
          revertLabels: {title: 'Original Title'},
          onRevertField,
        })}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', {name: 'Revert to: Original Title'}),
    );
    expect(onRevertField).toHaveBeenCalledWith('title');
  });

  test('the pending-image dialog renders only while a selection is pending', async () => {
    const {unmount} = await renderWithProviders(
      <RecipeFormPage
        {...formProps({
          pendingImage: {
            imageUri: 'https://example.com/picked.jpg',
            onUse: noop,
            onDiscard: noop,
          },
        })}
      />,
    );
    expect(
      screen.getByRole('button', {name: 'Use image'}),
    ).toBeInTheDocument();
    unmount();
    await renderWithProviders(<RecipeFormPage {...formProps()} />);
    expect(screen.queryByRole('button', {name: 'Use image'})).toBeNull();
  });

  test('the generate-description action renders only with its handler, and shows its busy state', async () => {
    const onGenerateDescription = jest.fn();
    const {unmount} = await renderWithProviders(
      <RecipeFormPage {...formProps({onGenerateDescription})} />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Generate description'}));
    expect(onGenerateDescription).toHaveBeenCalledTimes(1);
    unmount();
    await renderWithProviders(
      <RecipeFormPage
        {...formProps({onGenerateDescription, isGeneratingDescription: true})}
      />,
    );
    expect(screen.getByText('Generating…')).toBeInTheDocument();
  });

  test('renders the description error, submit error, and submitting label', async () => {
    await renderWithProviders(
      <RecipeFormPage
        {...formProps({
          descriptionError: 'Could not generate a description.',
          submitError: 'Save failed.',
          isSubmitting: true,
          submittingLabel: 'Saving…',
        })}
      />,
    );
    expect(
      screen.getByText('Could not generate a description.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Save failed.')).toBeInTheDocument();
    expect(screen.getByText('Saving…')).toBeInTheDocument();
  });

  test('renders the tags loading state while tags load', async () => {
    await renderWithProviders(
      <RecipeFormPage {...formProps({loadingTags: true})} />,
    );
    expect(screen.queryByRole('button', {name: 'Dinner'})).toBeNull();
  });

  test('renders the image section and the tags revert affordance', async () => {
    const onRevertTags = jest.fn();
    await renderWithProviders(
      <RecipeFormPage
        {...formProps({
          image: {
            imagePreviewUri: 'https://example.com/dish.jpg',
            onPickImageRequest: noop,
            onTakePhotoRequest: noop,
            onGenerateImageRequest: noop,
            onRemoveImage: noop,
          },
          tagsRevertLabel: 'Original tags',
          onRevertTags,
        })}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Revert to: Original tags'}));
    expect(onRevertTags).toHaveBeenCalledTimes(1);
  });

  test('a tags revert label without a handler renders no tags revert affordance', async () => {
    await renderWithProviders(
      <RecipeFormPage {...formProps({tagsRevertLabel: 'Original tags'})} />,
    );
    expect(
      screen.queryByRole('button', {name: 'Revert to: Original tags'}),
    ).toBeNull();
  });

  test('the changed-list banners render with and without revert handlers', async () => {
    const onRevertIngredients = jest.fn();
    const {unmount} = await renderWithProviders(
      <RecipeFormPage
        {...formProps({
          ...listProps,
          ingredientsChangedLabel: 'Ingredients changed',
          onRevertIngredients,
          instructionsChangedLabel: 'Instructions changed',
        })}
      />,
    );
    expect(screen.getByText('Ingredients changed')).toBeInTheDocument();
    expect(screen.getByText('Instructions changed')).toBeInTheDocument();
    unmount();
    await renderWithProviders(
      <RecipeFormPage
        {...formProps({
          ...listProps,
          ingredientsChangedLabel: 'Ingredients changed',
          instructionsChangedLabel: 'Instructions changed',
          onRevertInstructions: jest.fn(),
        })}
      />,
    );
    expect(screen.getByText('Ingredients changed')).toBeInTheDocument();
    expect(screen.getByText('Instructions changed')).toBeInTheDocument();
  });

  test('renders the ingredient-links section from its data prop', async () => {
    await renderWithProviders(
      <RecipeFormPage
        {...formProps({
          ingredientLinks: {
            steps: [
              {key: 'step-1', linkedIngredientNames: ['Chicken thighs']},
              {key: 'step-2', linkedIngredientNames: []},
            ],
            unreferencedIngredientNames: ['Tomato sauce'],
            canLink: true,
            onLinkIngredients: noop,
            onSuggestLinks: noop,
          },
        })}
      />,
    );
    expect(screen.getByText(/Tomato sauce/)).toBeInTheDocument();
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <RecipeFormPage {...formProps({footer: eciperayFooterFixture})} />,
    );
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });

  test('renders the image-crop dialog while the crop flow is open', async () => {
    const CropHarness: FC = () => {
      const imageCrop = useCropStoryProps();
      return <RecipeFormPage {...formProps({imageCrop})} />;
    };
    await renderWithProviders(<CropHarness />);
    expect(screen.getByRole('button', {name: 'Apply crop'})).toBeInTheDocument();
  });

  test('renders the ingredient-linking walk-through while it is open', async () => {
    const LinkingHarness: FC = () => {
      const ingredientLinking = useLinkingWalkthroughProps();
      return <RecipeFormPage {...formProps({ingredientLinking})} />;
    };
    await renderWithProviders(<LinkingHarness />);
    expect(screen.getByRole('button', {name: 'Done'})).toBeInTheDocument();
  });
});
