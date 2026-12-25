import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {
  mealCookingFixture,
  mealCookingStepIngredientsFixture,
} from './mealCookingFixtures.js';
import {
  MealCookingModePage,
  type MealCookingModePageProps,
} from './MealCookingModePage.js';

const baseProps: MealCookingModePageProps = {
  mealTitle: mealCookingFixture.mealTitle,
  steps: mealCookingFixture.steps,
  stepIndex: 1,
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

// Dedicated tests for the migrated MealCookingModePage host
// module (#1009, DS #1137; per DS #1103 its own test file),
// written directly in the client package's Jest setup
// (renderWithProviders from pageTestUtils, jest-dom matchers):
// the host module is the full inlined copy of the DS page (not
// a delegation wrapper) and renders with props passed straight
// through — meal title and combined step label over the active
// step's body, per-step ingredients panel only when the step
// carries one, nothing for an out-of-range index, and the error
// state with generic copy, meal title, and Done action. The
// host's data/step state stay covered by native's screen test.
describe('MealCookingModePage', () => {
  test('renders the active step with its combined step label', async () => {
    await renderWithProviders(<MealCookingModePage {...baseProps} />);
    expect(screen.getByText('Sunday Chicken Dinner')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Step 2 of 4 · Creamy Tuscan Garlic Chicken',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Sear in a hot pan until golden, about 5 minutes per side. Set aside.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Done')).toBeInTheDocument();
  });

  test("renders the active step's own ingredients panel", async () => {
    await renderWithProviders(
      <MealCookingModePage
        {...baseProps}
        steps={mealCookingStepIngredientsFixture}
        stepIndex={0}
      />,
    );
    expect(screen.getByText('For this step')).toBeInTheDocument();
    expect(screen.getByText('4 chicken breasts')).toBeInTheDocument();
    expect(screen.getByText('1 tbsp olive oil')).toBeInTheDocument();
  });

  test('renders no panel for a step carrying none', async () => {
    await renderWithProviders(
      <MealCookingModePage
        {...baseProps}
        steps={mealCookingStepIngredientsFixture}
        stepIndex={1}
      />,
    );
    expect(
      screen.getByText(
        'Add the garlic and sun-dried tomatoes and cook until fragrant.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('For this step')).not.toBeInTheDocument();
  });

  test('renders the last step with its combined step label', async () => {
    await renderWithProviders(
      <MealCookingModePage {...baseProps} stepIndex={3} />,
    );
    expect(
      screen.getByText('Step 4 of 4 · Fudgy Brownies'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Whisk the cocoa, sugar, and melted butter until glossy.',
      ),
    ).toBeInTheDocument();
  });

  test('renders no step content for an out-of-range step index', async () => {
    await renderWithProviders(
      <MealCookingModePage {...baseProps} stepIndex={99} />,
    );
    expect(screen.queryByText('Done')).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        'Sear in a hot pan until golden, about 5 minutes per side. Set aside.',
      ),
    ).not.toBeInTheDocument();
  });

  test('renders the error state with generic copy and the meal title', async () => {
    await renderWithProviders(
      <MealCookingModePage
        state="error"
        mealTitle={mealCookingFixture.mealTitle}
        onDone={() => {
          /* noop */
        }}
      />,
    );
    expect(screen.getByText('Sunday Chicken Dinner')).toBeInTheDocument();
    expect(
      screen.getByText(
        "Couldn't load the cook plan for this meal. Please try again.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Done')).toBeInTheDocument();
  });

  test('renders a host-supplied error message in the error state', async () => {
    await renderWithProviders(
      <MealCookingModePage
        state="error"
        errorMessage="The cook plan service is unavailable."
        onDone={() => {
          /* noop */
        }}
      />,
    );
    expect(screen.getByText('Cooking mode')).toBeInTheDocument();
    expect(
      screen.getByText('The cook plan service is unavailable.'),
    ).toBeInTheDocument();
  });
});
