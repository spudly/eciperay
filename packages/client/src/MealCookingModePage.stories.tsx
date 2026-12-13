import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState} from 'react';

import {
  mealCookingFixture,
  mealCookingStepIngredientsFixture,
} from './mealCookingFixtures.js';
import {MealCookingModePage} from './MealCookingModePage.js';

/**
 * Stories for the migrated MealCookingModePage (#1009, DS
 * #1137), adapted from spudly/design-system `main`
 * (src/pages/eciperay/MealCookingModePage.stories.tsx) beside
 * the page copy; they run in the web host's Storybook, which
 * globs @eciperay/client stories since the pages moved there
 * (#1033).
 *
 * Adaptations: the DS story's step-navigation helper
 * (useStepNavigation, a DS story utility) is inlined here as
 * local state with clamped prev/next, as the app screen holds
 * the index; the DS theme global is dropped (host stories carry
 * no theme global); and the DS LongBody story, whose capture
 * depends on the DS-internal shortPhone viewport parameter, is
 * not carried over.
 */
const meta: Meta<typeof MealCookingModePage> = {
  title: 'Pages/MealCookingModePage',
  component: MealCookingModePage,
};

export default meta;
type Story = StoryObj<typeof MealCookingModePage>;

const noop = () => {
  /* noop */
};

function Cooking({initialStep}: {initialStep: number}) {
  const steps = mealCookingFixture.steps;
  const [stepIndex, setStepIndex] = useState(initialStep);
  return (
    <MealCookingModePage
      mealTitle={mealCookingFixture.mealTitle}
      steps={steps}
      stepIndex={stepIndex}
      onPrev={() => {
        setStepIndex(current => Math.max(0, current - 1));
      }}
      onNext={() => {
        setStepIndex(current => Math.min(steps.length - 1, current + 1));
      }}
      onDone={noop}
    />
  );
}

export const Default: Story = {
  render: () => <Cooking initialStep={1} />,
};

/**
 * The #729 regression pin, kept under the #752 full-screen
 * frame: with no footer anywhere in the composition, the
 * overlay must still cover the full viewport.
 */
export const NoFooter: Story = {
  render: () => (
    <MealCookingModePage
      mealTitle={mealCookingFixture.mealTitle}
      steps={mealCookingFixture.steps}
      stepIndex={1}
      onPrev={noop}
      onNext={noop}
      onDone={noop}
    />
  ),
};

/**
 * The opt-in per-step ingredients panel (#919): the active
 * step carries its own panel, rendered between the step label
 * and the body; steps that carry none render no panel.
 */
export const WithStepIngredients: Story = {
  render: () => (
    <MealCookingModePage
      mealTitle={mealCookingFixture.mealTitle}
      steps={mealCookingStepIngredientsFixture}
      stepIndex={0}
      onPrev={noop}
      onNext={noop}
      onDone={noop}
    />
  ),
};

export const FirstStep: Story = {
  render: () => <Cooking initialStep={0} />,
};

export const LastStep: Story = {
  render: () => (
    <Cooking initialStep={mealCookingFixture.steps.length - 1} />
  ),
};

/**
 * The load-error state (eciperay#338): the cook-plan request
 * failed, so there are no steps to show — the page renders its
 * error alert under the meal's title, with Done as the way out.
 */
export const LoadError: Story = {
  render: () => (
    <MealCookingModePage
      state="error"
      mealTitle={mealCookingFixture.mealTitle}
      onDone={noop}
    />
  ),
};
