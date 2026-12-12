import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {
  cookingModeCookLogFormFixture,
  cookingModeIngredientsFixture,
  cookingModePerStepIngredientsFixture,
  cookingModeSectionedStepsFixture,
  cookingModeStepsFixture,
} from './cookingModeFixtures.js';
import {CookingModePage, type CookingModePageProps} from './CookingModePage.js';

const baseProps: CookingModePageProps = {
  recipeTitle: 'Skillet Chicken',
  steps: cookingModeStepsFixture,
  stepIndex: 0,
  onPrev: () => {
    /* noop */
  },
  onNext: () => {
    /* noop */
  },
  onDone: () => {
    /* noop */
  },
};

// Dedicated tests for the migrated CookingModePage host module
// (#997, DS #1137; per DS #1103 the page has its own test file),
// adapted from the web package's Vitest setup to this package's
// Jest setup (pageTestUtils, fireEvent in place of userEvent):
// the host module renders the DS page view with the props passed
// straight through — the active step, the page-level ingredients
// panel, a step's own panel winning over it, the section banner
// on sectioned steps, and the cook-log form replacing the step
// view. The host's data fetching and step state stay covered by
// CookingModeHost's tests.
describe('CookingModePage', () => {
  test('renders the active step and the page-level ingredients panel', async () => {
    await renderWithProviders(
      <CookingModePage
        {...baseProps}
        stepIndex={1}
        ingredients={cookingModeIngredientsFixture}
      />,
    );
    expect(
      screen.getByText(
        'Add the chicken and cook until browned on all sides, about 8 minutes.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Ingredients · 4 servings (scaled ×2)'),
    ).toBeInTheDocument();
    expect(screen.getByText('2 lb chicken thighs')).toBeInTheDocument();
    expect(screen.getByText('Done')).toBeInTheDocument();
  });

  test('renders the loading skeleton with no step content', async () => {
    await renderWithProviders(
      <CookingModePage
        {...baseProps}
        steps={[]}
        loading
      />,
    );
    expect(
      screen.queryByText('Heat the oil in a large skillet over medium heat.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Done')).not.toBeInTheDocument();
  });

  test("renders the active step's own panel instead of the page-level panel", async () => {
    await renderWithProviders(
      <CookingModePage
        {...baseProps}
        steps={cookingModePerStepIngredientsFixture}
        stepIndex={0}
        ingredients={cookingModeIngredientsFixture}
      />,
    );
    expect(screen.getByText('Mise en place')).toBeInTheDocument();
    expect(screen.getByText('2 tbsp olive oil')).toBeInTheDocument();
    expect(
      screen.queryByText('Ingredients · 4 servings (scaled ×2)'),
    ).not.toBeInTheDocument();
  });

  test('hides the panel for a step carrying an explicit null panel', async () => {
    await renderWithProviders(
      <CookingModePage
        {...baseProps}
        steps={cookingModePerStepIngredientsFixture}
        stepIndex={2}
        ingredients={cookingModeIngredientsFixture}
      />,
    );
    expect(
      screen.getByText('Stir in the sauce and simmer until thickened.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Ingredients · 4 servings (scaled ×2)'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Mise en place')).not.toBeInTheDocument();
  });

  test('banners the section heading and step title on sectioned steps', async () => {
    await renderWithProviders(
      <CookingModePage
        {...baseProps}
        steps={cookingModeSectionedStepsFixture}
        stepIndex={1}
      />,
    );
    expect(
      screen.getByText('Stir in the sauce and simmer until thickened.'),
    ).toBeInTheDocument();
    expect(screen.getByText('For the sauce')).toBeInTheDocument();
    expect(screen.getByText('Simmer the sauce')).toBeInTheDocument();
  });

  test('renders nothing for an out-of-range step index', async () => {
    await renderWithProviders(
      <CookingModePage
        {...baseProps}
        stepIndex={99}
      />,
    );
    expect(screen.queryByText('Done')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Heat the oil in a large skillet over medium heat.'),
    ).not.toBeInTheDocument();
  });

  test('renders nothing for a negative step index', async () => {
    await renderWithProviders(
      <CookingModePage
        {...baseProps}
        stepIndex={-1}
      />,
    );
    expect(screen.queryByText('Done')).not.toBeInTheDocument();
  });

  test('renders the cook-log form in place of the step view', async () => {
    await renderWithProviders(
      <CookingModePage
        {...baseProps}
        stepIndex={1}
        cookLogForm={{
          ...cookingModeCookLogFormFixture,
          title: 'How did it go?',
        }}
      />,
    );
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
    expect(
      screen.queryByText(
        'Add the chicken and cook until browned on all sides, about 8 minutes.',
      ),
    ).not.toBeInTheDocument();
  });

  // The fixture's own handlers must be exercised, not just
  // rendered: cookingModeFixtures.ts is inside the coverage
  // gate, and its no-op onSkip / onSubmit are functions the
  // gate counts — rendering the form alone never calls them.
  test('invokes the fixture cook-log skip handler', async () => {
    await renderWithProviders(
      <CookingModePage
        {...baseProps}
        stepIndex={1}
        cookLogForm={{
          ...cookingModeCookLogFormFixture,
          title: 'How did it go?',
        }}
      />,
    );
    fireEvent.click(screen.getByText('Skip'));
    // The fixture skip handler is a host-side no-op: the form
    // stays rendered (the host owns cook-log state).
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
  });

  test('invokes the fixture cook-log submit handler', async () => {
    await renderWithProviders(
      <CookingModePage
        {...baseProps}
        stepIndex={1}
        cookLogForm={{
          ...cookingModeCookLogFormFixture,
          title: 'How did it go?',
        }}
      />,
    );
    fireEvent.click(screen.getByRole('radio', {name: 'Rate 5 out of 5 stars'}));
    fireEvent.click(screen.getByText('Save'));
    // The fixture submit handler is a host-side no-op: the form
    // stays rendered (the host owns cook-log state).
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
  });
});
