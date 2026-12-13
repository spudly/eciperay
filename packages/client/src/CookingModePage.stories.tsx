/* eslint-disable max-lines -- single component's story catalog is one cohesive demo unit; splitting it across files would scatter the stories reviewers browse together (as in the DS original, #902 T4) */
import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState, type FC} from 'react';

import {
  cookingModeCookLogFormFixture,
  cookingModeIngredientsFixture,
  cookingModePerStepIngredientsFixture,
  cookingModeSectionedStepsFixture,
  cookingModeStepsFixture,
} from './cookingModeFixtures.js';
import {CookingModePage} from './CookingModePage.js';

/**
 * Stories for the migrated CookingModePage (#997, DS #1137),
 * copied from spudly/design-system `main`
 * (src/pages/eciperay/CookingModePage.stories.tsx) beside the
 * page copy; they run in the web host's Storybook (#991), which
 * globs @eciperay/client stories since the pages moved there
 * (#1033).
 */
const meta: Meta<typeof CookingModePage> = {
  title: 'Pages/CookingModePage',
  component: CookingModePage,
};

export default meta;
type Story = StoryObj<typeof CookingModePage>;

const noop = () => {
  /* noop */
};

const cookingBase = {
  recipeTitle: 'Skillet Chicken',
  onPrev: noop,
  onNext: noop,
  onDone: noop,
};

export const FirstStep: Story = {
  render: () => (
    <CookingModePage
      {...cookingBase}
      steps={cookingModeStepsFixture}
      stepIndex={0}
    />
  ),
};

export const WithIngredientsPanel: Story = {
  render: () => (
    <CookingModePage
      {...cookingBase}
      steps={cookingModeStepsFixture}
      stepIndex={1}
      ingredients={cookingModeIngredientsFixture}
    />
  ),
};

/**
 * The #729 regression pin: with no footer anywhere in the
 * composition, the overlay must still cover the full viewport.
 */
export const NoFooter: Story = {
  render: () => (
    <CookingModePage
      {...cookingBase}
      steps={cookingModeStepsFixture}
      stepIndex={1}
      ingredients={cookingModeIngredientsFixture}
    />
  ),
};

export const Loading: Story = {
  render: () => (
    <CookingModePage {...cookingBase} steps={[]} stepIndex={0} loading />
  ),
};

export const LastStep: Story = {
  render: () => (
    <CookingModePage
      {...cookingBase}
      steps={cookingModeStepsFixture}
      stepIndex={2}
    />
  ),
};

/**
 * The cook-log form open (#871): the host passes `cookLogForm`
 * data (from its Done handling), and the page replaces the step
 * view with the dark RatingForm — a valid step sits underneath,
 * so the capture proves the form replaces it.
 */
export const CookLogFormOpen: Story = {
  render: () => (
    <CookingModePage
      {...cookingBase}
      steps={cookingModeStepsFixture}
      stepIndex={1}
      cookLogForm={cookingModeCookLogFormFixture}
    />
  ),
};

type PerStepCookingProps = Record<string, never>;

const PerStepCooking: FC<PerStepCookingProps> = () => {
  const [stepIndex, setStepIndex] = useState(1);
  return (
    <CookingModePage
      recipeTitle="Skillet Chicken"
      steps={cookingModePerStepIngredientsFixture}
      stepIndex={stepIndex}
      onPrev={() => {
        setStepIndex(current => Math.max(0, current - 1));
      }}
      onNext={() => {
        setStepIndex(current =>
          Math.min(
            cookingModePerStepIngredientsFixture.length - 1,
            current + 1,
          ),
        );
      }}
      onDone={noop}
    />
  );
};

/**
 * Per-step ingredients (#919): each step carries its own panel
 * and no page-level panel is passed, so the panel changes as
 * the step index moves. The story holds the index, as the host
 * does, so prev / next swap the panel with the step.
 */
export const PerStepIngredients: Story = {
  render: () => <PerStepCooking />,
};

/**
 * The explicit-null case (#919): the active step carries
 * `ingredients: null`, so no panel renders for it even though
 * the other steps carry panels of their own.
 */
export const StepPanelHidden: Story = {
  render: () => (
    <CookingModePage
      {...cookingBase}
      steps={cookingModePerStepIngredientsFixture}
      stepIndex={2}
    />
  ),
};

type SwipeCookingProps = Record<string, never>;

const SwipeCooking: FC<SwipeCookingProps> = () => {
  const [stepIndex, setStepIndex] = useState(0);
  const [startX, setStartX] = useState(0);
  return (
    <CookingModePage
      recipeTitle="Skillet Chicken"
      steps={cookingModeStepsFixture}
      stepIndex={stepIndex}
      onResponderGrant={event => {
        setStartX(event.nativeEvent.pageX);
      }}
      onResponderRelease={event => {
        const delta = startX - event.nativeEvent.pageX;
        if (delta > 50) {
          setStepIndex(current =>
            Math.min(cookingModeStepsFixture.length - 1, current + 1),
          );
        }
        if (delta < -50) {
          setStepIndex(current => Math.max(0, current - 1));
        }
      }}
      onPrev={() => {
        setStepIndex(current => Math.max(0, current - 1));
      }}
      onNext={() => {
        setStepIndex(current =>
          Math.min(cookingModeStepsFixture.length - 1, current + 1),
        );
      }}
      onDone={noop}
    />
  );
};

/**
 * Swipe navigation (#982): the host passes its responder
 * handlers and the page's own SwipeShellView fills the
 * full-screen frame and forwards them. The story holds the
 * step index and the gesture's start position the way the
 * host does: the grant records the start, the release settles
 * next / prev past a 50px threshold.
 */
export const SwipeNavigation: Story = {
  render: () => <SwipeCooking />,
};

/**
 * Sectioned steps (#1081): the story starts on the second step
 * row — the simmer step — so progress reads "Step 2 of 3", the
 * "For the sauce" heading banners it, and its title renders
 * above its body.
 */
export const SectionedSteps: Story = {
  render: () => (
    <CookingModePage
      {...cookingBase}
      steps={cookingModeSectionedStepsFixture}
      stepIndex={1}
    />
  ),
};
