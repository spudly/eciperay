import {act, fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {
  adminDataQualityNavFixture,
  adminDataQualityRowsFixture,
} from './adminDataQualityFixtures.js';
import {
  AdminDataQualityPage,
  type AdminDataQualityRow,
} from './AdminDataQualityPage.js';

// jsdom has no Web Animations API: Tamagui's Spinner (rendered by a
// Button in its loading state, which the page's pending operation
// sets) calls svg.animate() on mount and throws without this stub.
Element.prototype.animate = () =>
  ({
    cancel: () => {
      /* noop */
    },
    finish: () => {
      /* noop */
    },
    pause: () => {
      /* noop */
    },
    play: () => {
      /* noop */
    },
    finished: Promise.resolve(),
  }) as unknown as Animation;

const firstButton = (name: string): HTMLElement => {
  const button = screen.getAllByRole('button', {name})[0];
  if (!button) throw new Error(`missing button: ${name}`);
  return button;
};

const firstByLabel = (label: string): HTMLElement => {
  const field = screen.getAllByLabelText(label)[0];
  if (!field) throw new Error(`missing field: ${label}`);
  return field;
};

const noopHandlers = {
  onGenerateImage: () => {
    /* noop */
  },
  onRunLinking: () => {
    /* noop */
  },
  onSetProvenance: () => {
    /* noop */
  },
  onReword: () => {
    /* noop */
  },
  onMakePublic: () => {
    /* noop */
  },
};

// Adapted from the DS page's contract (#993 migration, DS
// AdminDataQualityPage.test.ts): the migrated host copy renders
// the page title, groups its rows under their issue-kind
// headings, offers the mechanical fix for the issue a row
// actually has, and renders the empty state for an empty queue.
describe('AdminDataQualityPage (#993)', () => {
  test('renders its title and a row under its issue heading', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
      />,
    );
    expect(screen.getByText('Data quality')).toBeTruthy();
    expect(
      screen.getAllByText('Weeknight Tomato Pasta').length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('cook@example.com').length).toBeGreaterThan(0);
  });

  test('requests row thumbnails through the resize API at thumbnail width (#1270)', async () => {
    const bucketUrl =
      'https://project.supabase.co/storage/v1/object/public/recipe-images/recipe-9/photo.jpg';
    const rows: AdminDataQualityRow[] = [
      {
        recipeId: 'recipe-bucket',
        versionId: 'version-bucket',
        title: 'Bucket Photo Stew',
        ownerEmail: 'bucket@example.com',
        visibility: 'private',
        imageUrl: bucketUrl,
        provenance: {source: 'original', detail: null},
        warnings: [],
        issues: ['never-linked'],
      },
      {
        recipeId: 'recipe-external',
        versionId: 'version-external',
        title: 'External Photo Soup',
        ownerEmail: 'external@example.com',
        visibility: 'private',
        imageUrl: 'https://example.com/soup.jpg',
        provenance: {source: 'original', detail: null},
        warnings: [],
        issues: ['never-linked'],
      },
    ];
    const {container} = await renderWithProviders(
      <AdminDataQualityPage rows={rows} {...noopHandlers} />,
    );
    const srcs = Array.from(container.querySelectorAll('img')).map(img =>
      img.getAttribute('src'),
    );
    expect(srcs).toContain(
      '/api/images/resize?path=recipe-9%2Fphoto.jpg&w=64',
    );
    expect(srcs).not.toContain(bucketUrl);
    // Non-bucket images pass through untouched, as before.
    expect(srcs).toContain('https://example.com/soup.jpg');
  });

  test('renders missing-step warning labels with and without a step number (#1083)', async () => {
    const rows: AdminDataQualityRow[] = [
      {
        recipeId: 'recipe-missing-step-1',
        versionId: 'version-missing-step-1',
        title: 'Sauce-Less Pasta',
        ownerEmail: 'sauce@example.com',
        visibility: 'private',
        imageUrl: 'https://example.com/pasta.jpg',
        provenance: {source: 'import_url', detail: 'https://example.com/pasta'},
        warnings: [
          {kind: 'missing-step', preparationTerm: 'sauce', stepNumber: 4},
        ],
        issues: ['missing-step'],
      },
      {
        recipeId: 'recipe-missing-step-2',
        versionId: 'version-missing-step-2',
        title: 'Dough-Less Pizza',
        ownerEmail: 'dough@example.com',
        visibility: 'private',
        imageUrl: 'https://example.com/pizza.jpg',
        provenance: {source: 'import_url', detail: 'https://example.com/pizza'},
        warnings: [{kind: 'missing-step', preparationTerm: 'dough'}],
        issues: ['missing-step'],
      },
    ];
    await renderWithProviders(
      <AdminDataQualityPage rows={rows} {...noopHandlers} />,
    );
    expect(screen.getByText('Missing step: sauce (step 4)')).toBeTruthy();
    expect(screen.getByText('Missing step: dough')).toBeTruthy();
  });

  test('offers generate image only on a no-image row', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
      />,
    );
    expect(
      screen.getAllByRole('button', {
        name: 'Generate image for Weeknight Tomato Pasta',
      }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('button', {
        name: "Generate image for Grandma's Cookbook Cake",
      }),
    ).toBeNull();
  });

  test('renders the empty state for an empty queue', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={[]}
        {...noopHandlers}
      />,
    );
    expect(screen.getByText('No recipes need attention.')).toBeTruthy();
  });
  test('renders the loading skeleton rows', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={[]}
        loading
        {...noopHandlers}
      />,
    );
    expect(screen.getByText('Data quality')).toBeTruthy();
    expect(screen.queryByText('No recipes need attention.')).toBeNull();
  });

  test('renders the admin section nav when supplied', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        adminNav={adminDataQualityNavFixture}
        {...noopHandlers}
      />,
    );
    expect(screen.getByText('Data quality')).toBeTruthy();
  });

  test('renders seeded failure and success toasts', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        initialFailedOperation="generateImage"
        {...noopHandlers}
      />,
    );
    expect(
      screen.getByText("Couldn't generate the image. Please try again."),
    ).toBeTruthy();
  });

  test('renders a seeded success toast', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        initialToastOperation="reword"
        {...noopHandlers}
      />,
    );
    expect(screen.getByText('Recipe reworded.')).toBeTruthy();
  });

  // #1085: the Toast card is presentational and runs no timer, so
  // the page must clear its toast state itself — before this test
  // existed, a toast stayed on screen until the next operation.
  test('auto-dismisses a success toast after 4 seconds (#1085)', async () => {
    jest.useFakeTimers();
    try {
      await renderWithProviders(
        <AdminDataQualityPage
          rows={adminDataQualityRowsFixture}
          initialToastOperation="reword"
          {...noopHandlers}
        />,
      );
      expect(screen.getByText('Recipe reworded.')).toBeTruthy();
      act(() => {
        jest.advanceTimersByTime(3999);
      });
      expect(screen.getByText('Recipe reworded.')).toBeTruthy();
      act(() => {
        jest.advanceTimersByTime(1);
      });
      expect(screen.queryByText('Recipe reworded.')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  test('auto-dismisses a failure toast after 4 seconds (#1085)', async () => {
    jest.useFakeTimers();
    try {
      await renderWithProviders(
        <AdminDataQualityPage
          rows={adminDataQualityRowsFixture}
          initialFailedOperation="generateImage"
          {...noopHandlers}
        />,
      );
      expect(
        screen.getByText("Couldn't generate the image. Please try again."),
      ).toBeTruthy();
      act(() => {
        jest.advanceTimersByTime(4000);
      });
      expect(
        screen.queryByText("Couldn't generate the image. Please try again."),
      ).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  test('renders the seeded pending operation state', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        initialPendingOperation={{
          recipeId: 'recipe-1',
          operation: 'generateImage',
        }}
        {...noopHandlers}
      />,
    );
    expect(
      screen.getAllByRole('button', {
        name: 'Generate image for Weeknight Tomato Pasta',
      }).length,
    ).toBeGreaterThan(0);
  });

  test('generate image success shows the success toast', async () => {
    const onGenerateImage = jest.fn();
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        onGenerateImage={onGenerateImage}
      />,
    );
    fireEvent.click(firstButton('Generate image for Weeknight Tomato Pasta'));
    expect(await screen.findByText('Image generated.')).toBeTruthy();
    expect(onGenerateImage).toHaveBeenCalledWith('recipe-1');
  });

  test('a handler returning false shows the failure toast', async () => {
    const onRunLinking = jest.fn(() => false);
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        onRunLinking={onRunLinking}
      />,
    );
    fireEvent.click(firstButton("Run linking for Grandma's Cookbook Cake"));
    expect(
      await screen.findByText(
        "Couldn't run the linking pass. Please try again.",
      ),
    ).toBeTruthy();
  });

  test('a rejecting handler shows the failure toast', async () => {
    const onReword = jest.fn(() => Promise.reject(new Error('boom')));
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        onReword={onReword}
      />,
    );
    fireEvent.click(firstButton('Reword Weeknight Tomato Pasta'));
    expect(
      await screen.findByText("Couldn't reword the recipe. Please try again."),
    ).toBeTruthy();
  });

  test('make public succeeds for a row with provenance', async () => {
    const onMakePublic = jest.fn();
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        onMakePublic={onMakePublic}
      />,
    );
    fireEvent.click(firstButton("Make Grandma's Cookbook Cake public"));
    expect(await screen.findByText('Recipe made public.')).toBeTruthy();
    expect(onMakePublic).toHaveBeenCalledWith('recipe-2');
  });

  test('make public is disabled without provenance, with the hint shown', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
      />,
    );
    expect(screen.getAllByText(/Set provenance first/).length).toBeGreaterThan(
      0,
    );
    const button = firstButton('Make Weeknight Tomato Pasta public');
    expect(button.getAttribute('aria-disabled')).toBe('true');
  });

  test('filtering to a kind with no rows shows the filter empty state', async () => {
    const {container} = await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
      />,
    );
    const filterSelect = container.querySelector('select');
    if (!filterSelect) throw new Error('filter select missing');
    fireEvent.change(filterSelect, {target: {value: 'needs-reword'}});
    expect(screen.getByText('No recipes match this filter.')).toBeTruthy();
    fireEvent.change(filterSelect, {target: {value: 'no-image'}});
    expect(screen.getByRole('heading', {name: 'No image'})).toBeTruthy();
    expect(screen.queryByText('No recipes match this filter.')).toBeNull();
  });

  test('a row with no warnings and null-detail provenance renders plainly', async () => {
    const rows: AdminDataQualityRow[] = [
      {
        recipeId: 'recipe-x',
        versionId: 'version-x',
        title: 'Plain Row',
        ownerEmail: 'plain@example.com',
        visibility: 'public',
        imageUrl: null,
        provenance: {source: 'original', detail: null},
        warnings: [],
        issues: ['no-image'],
      },
      {
        recipeId: 'recipe-y',
        versionId: 'version-y',
        title: 'Mystery Row',
        ownerEmail: 'mystery@example.com',
        visibility: 'public',
        imageUrl: null,
        provenance: {
          source: 'mystery' as AdminDataQualityRow['provenance'] extends {
            source: infer S;
          }
            ? S
            : never,
          detail: null,
        },
        warnings: [],
        issues: ['no-image'],
      },
    ];
    await renderWithProviders(
      <AdminDataQualityPage
        rows={rows}
        {...noopHandlers}
      />,
    );
    expect(screen.getByText(/Provenance: Original/)).toBeTruthy();
    expect(screen.getByText(/Provenance: mystery/)).toBeTruthy();
    expect(screen.queryByRole('button', {name: 'Reword Plain Row'})).toBeNull();
    expect(
      screen.queryByRole('button', {name: 'Make Plain Row public'}),
    ).toBeNull();
  });

  test('provenance editor cancels without saving', async () => {
    const onSetProvenance = jest.fn();
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        onSetProvenance={onSetProvenance}
      />,
    );
    fireEvent.click(firstButton('Set provenance for Weeknight Tomato Pasta'));
    expect(
      screen.getAllByLabelText('Provenance source').length,
    ).toBeGreaterThan(0);
    fireEvent.click(firstButton('Cancel provenance edit'));
    expect(screen.queryByLabelText('Provenance source')).toBeNull();
    expect(onSetProvenance).not.toHaveBeenCalled();
  });

  test('provenance editor saves a URL source after validation', async () => {
    const onSetProvenance = jest.fn();
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        onSetProvenance={onSetProvenance}
      />,
    );
    fireEvent.click(firstButton('Set provenance for Weeknight Tomato Pasta'));
    const sourceSelect = firstByLabel('Provenance source');
    fireEvent.change(sourceSelect, {target: {value: 'import_url'}});
    expect(
      screen.getAllByText('Enter a valid http(s) URL for the source.').length,
    ).toBeGreaterThan(0);
    const urlField = firstByLabel('Source URL');
    fireEvent.change(urlField, {target: {value: 'ftp://example.com/x'}});
    expect(
      screen.getAllByText('Enter a valid http(s) URL for the source.').length,
    ).toBeGreaterThan(0);
    fireEvent.change(urlField, {target: {value: 'not a url'}});
    expect(
      screen.getAllByText('Enter a valid http(s) URL for the source.').length,
    ).toBeGreaterThan(0);
    // The save guard refuses while the URL is invalid.
    fireEvent.click(firstButton('Save provenance for Weeknight Tomato Pasta'));
    expect(onSetProvenance).not.toHaveBeenCalled();
    fireEvent.change(urlField, {target: {value: 'https://example.com/recipe'}});
    expect(
      screen.queryByText('Enter a valid http(s) URL for the source.'),
    ).toBeNull();
    fireEvent.click(firstButton('Save provenance for Weeknight Tomato Pasta'));
    expect(await screen.findByText('Provenance saved.')).toBeTruthy();
    expect(onSetProvenance).toHaveBeenCalledWith('recipe-1', {
      source: 'import_url',
      detail: 'https://example.com/recipe',
    });
    expect(screen.queryByLabelText('Provenance source')).toBeNull();
  });

  test('provenance editor saves free-text and no-detail sources', async () => {
    const onSetProvenance = jest.fn();
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        onSetProvenance={onSetProvenance}
      />,
    );
    fireEvent.click(firstButton('Set provenance for Weeknight Tomato Pasta'));
    const sourceSelect = firstByLabel('Provenance source');
    fireEvent.change(sourceSelect, {target: {value: 'other'}});
    fireEvent.change(firstByLabel('Source detail'), {
      target: {value: 'Aunt May'},
    });
    fireEvent.click(firstButton('Save provenance for Weeknight Tomato Pasta'));
    expect(await screen.findByText('Provenance saved.')).toBeTruthy();
    expect(onSetProvenance).toHaveBeenCalledWith('recipe-1', {
      source: 'other',
      detail: 'Aunt May',
    });
  });

  test('provenance editor saves an empty free-text detail as null', async () => {
    const onSetProvenance = jest.fn();
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        onSetProvenance={onSetProvenance}
      />,
    );
    fireEvent.click(firstButton('Set provenance for Weeknight Tomato Pasta'));
    const sourceSelect = firstByLabel('Provenance source');
    fireEvent.change(sourceSelect, {target: {value: 'import_cookbook_photo'}});
    fireEvent.click(firstButton('Save provenance for Weeknight Tomato Pasta'));
    expect(await screen.findByText('Provenance saved.')).toBeTruthy();
    expect(onSetProvenance).toHaveBeenCalledWith('recipe-1', {
      source: 'import_cookbook_photo',
      detail: null,
    });
  });

  test('provenance editor opens prefilled for a row with provenance and keeps the editor open on failure', async () => {
    const onSetProvenance = jest.fn(() => false);
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        onSetProvenance={onSetProvenance}
      />,
    );
    fireEvent.click(firstButton("Set provenance for Grandma's Cookbook Cake"));
    const detailField = firstByLabel('Cookbook');
    expect((detailField as HTMLInputElement).value).toBe(
      'Family Cookbook, p. 42',
    );
    fireEvent.click(firstButton("Save provenance for Grandma's Cookbook Cake"));
    expect(
      await screen.findByText(
        "Couldn't save the provenance. Please try again.",
      ),
    ).toBeTruthy();
    expect(
      screen.getAllByLabelText('Provenance source').length,
    ).toBeGreaterThan(0);
  });

  test('provenance editor seeded open renders its editor', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        initialEditingProvenanceRecipeId="recipe-3"
        {...noopHandlers}
      />,
    );
    expect(
      screen.getAllByLabelText('Provenance source').length,
    ).toBeGreaterThan(0);
  });
  test('provenance editor saves a no-detail source with a null detail', async () => {
    const onSetProvenance = jest.fn();
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        onSetProvenance={onSetProvenance}
      />,
    );
    fireEvent.click(firstButton('Set provenance for Weeknight Tomato Pasta'));
    // The editor starts on the 'unknown' source, whose detail
    // kind is 'none': saving sends a null detail.
    fireEvent.click(firstButton('Save provenance for Weeknight Tomato Pasta'));
    expect(await screen.findByText('Provenance saved.')).toBeTruthy();
    expect(onSetProvenance).toHaveBeenCalledWith('recipe-1', {
      source: 'unknown',
      detail: null,
    });
  });

  test('provenance editor opens for a row with an unknown provenance source', async () => {
    const rows: AdminDataQualityRow[] = [
      {
        recipeId: 'recipe-y',
        versionId: 'version-y',
        title: 'Mystery Row',
        ownerEmail: 'mystery@example.com',
        visibility: 'public',
        imageUrl: null,
        provenance: {
          source: 'mystery' as AdminDataQualityRow['provenance'] extends {
            source: infer S;
          }
            ? S
            : never,
          detail: null,
        },
        warnings: [],
        issues: ['no-image'],
      },
    ];
    await renderWithProviders(
      <AdminDataQualityPage
        rows={rows}
        {...noopHandlers}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', {name: 'Set provenance for Mystery Row'}),
    );
    // The unknown source is not in the editor's option list, so
    // no detail field renders for it.
    expect(
      screen.getByRole('button', {name: 'Save provenance for Mystery Row'}),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Source URL')).toBeNull();
  });

  test('renders nutrition matches to confirm and confirms one (#1051)', async () => {
    const onConfirmNutritionMatch = jest.fn(() => true);
    const onRejectNutritionMatch = jest.fn(() => true);
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        nutritionMatches={[
          {
            nutritionId: 'nutrition-1',
            ingredientName: 'hazelnut spread',
            usageCount: 3,
            candidates: [
              {
                candidateId: 'candidate-1',
                provenance: 'open_food_facts',
                sourceRef: '3017620422003',
                sourceDataset: null,
                sourceBrand: 'Nutella',
                matchedName: 'Hazelnut spread',
                score: 0.5,
                caloriesKcal: 539,
                proteinG: 6.3,
                carbsG: 57.5,
                fiberG: 3.4,
                fatG: 30.9,
                sodiumMg: 42,
              },
            ],
          },
        ]}
        onConfirmNutritionMatch={onConfirmNutritionMatch}
        onRejectNutritionMatch={onRejectNutritionMatch}
      />,
    );
    expect(screen.getByText('Nutrition matches to confirm')).toBeTruthy();
    expect(screen.getByText('hazelnut spread')).toBeTruthy();
    // The OFF candidate carries its ODbL attribution in the section.
    expect(
      screen.getByText(/Open Food Facts contributors/),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm match Hazelnut spread for hazelnut spread',
      }),
    );
    expect(onConfirmNutritionMatch).toHaveBeenCalledWith(
      'nutrition-1',
      'candidate-1',
    );
    expect(
      await screen.findByText('Nutrition match confirmed.'),
    ).toBeTruthy();
  });

  test('keeps the AI estimate from the nutrition match section (#1051)', async () => {
    const onConfirmNutritionMatch = jest.fn(() => true);
    const onRejectNutritionMatch = jest.fn(() => true);
    await renderWithProviders(
      <AdminDataQualityPage
        rows={[]}
        {...noopHandlers}
        nutritionMatches={[
          {
            nutritionId: 'nutrition-2',
            ingredientName: 'tahini',
            usageCount: 1,
            candidates: [
              {
                candidateId: 'candidate-2',
                provenance: 'usda_fdc',
                sourceRef: '172000',
                sourceDataset: 'sr_legacy',
                sourceBrand: null,
                matchedName: 'Tahini paste',
                score: 0.55,
                caloriesKcal: 595,
                proteinG: 17,
                carbsG: 21,
                fiberG: 9,
                fatG: 54,
                sodiumMg: 35,
              },
            ],
          },
        ]}
        onConfirmNutritionMatch={onConfirmNutritionMatch}
        onRejectNutritionMatch={onRejectNutritionMatch}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', {name: 'Keep AI estimate for tahini'}),
    );
    expect(onRejectNutritionMatch).toHaveBeenCalledWith('nutrition-2');
    expect(await screen.findByText('AI estimate kept.')).toBeTruthy();
  });

  test('renders no nutrition section when handlers are not supplied (#1051)', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={[]}
        {...noopHandlers}
        nutritionMatches={[
          {
            nutritionId: 'nutrition-3',
            ingredientName: 'tahini',
            usageCount: 1,
            candidates: [
              {
                candidateId: 'candidate-3',
                provenance: 'usda_fdc',
                sourceRef: '172000',
                sourceDataset: 'sr_legacy',
                sourceBrand: null,
                matchedName: 'Tahini paste',
                score: 0.55,
                caloriesKcal: null,
                proteinG: null,
                carbsG: null,
                fiberG: null,
                fatG: null,
                sodiumMg: null,
              },
            ],
          },
        ]}
      />,
    );
    expect(screen.queryByText('Nutrition matches to confirm')).toBeNull();
  });

  test('renders a candidate with no stored values without a values line (#1051)', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={[]}
        {...noopHandlers}
        nutritionMatches={[
          {
            nutritionId: 'nutrition-3',
            ingredientName: 'tahini',
            usageCount: 1,
            candidates: [
              {
                candidateId: 'candidate-3',
                provenance: 'usda_fdc',
                sourceRef: '172000',
                sourceDataset: 'sr_legacy',
                sourceBrand: null,
                matchedName: 'Tahini paste',
                score: 0.55,
                caloriesKcal: null,
                proteinG: null,
                carbsG: null,
                fiberG: null,
                fatG: null,
                sodiumMg: null,
              },
            ],
          },
        ]}
        onConfirmNutritionMatch={() => true}
        onRejectNutritionMatch={() => true}
        initialPendingOperation={{
          recipeId: 'nutrition-3',
          operation: 'confirmNutritionMatch',
        }}
      />,
    );
    expect(screen.getByText('Tahini paste')).toBeTruthy();
    expect(screen.queryByText(/per 100g/)).toBeNull();
  });

  test('an async handler settles through the pending state', async () => {
    const onGenerateImage = jest.fn(
      () =>
        new Promise<void>(resolve => {
          setTimeout(resolve, 10);
        }),
    );
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
        onGenerateImage={onGenerateImage}
      />,
    );
    fireEvent.click(firstButton('Generate image for Weeknight Tomato Pasta'));
    expect(await screen.findByText('Image generated.')).toBeTruthy();
  });
});
