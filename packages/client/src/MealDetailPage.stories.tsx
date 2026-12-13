import type {Meta, StoryObj} from '@storybook/react-vite';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {mealDetailFixture} from './mealDetailFixtures.js';
import {MealDetailPage} from './MealDetailPage.js';

/**
 * Stories for the migrated MealDetailPage (#1010, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/MealDetailPage.stories.tsx) beside the
 * page copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there (#1034).
 * The fixture's third member carries the unavailable state
 * (access lost), so the default story pins the suffix +
 * non-pressable row alongside the pressable ones.
 *
 * Adaptations: the DS theme global is dropped (host stories
 * carry no theme global), and the footer fixture is the host's
 * existing copy in feedbackFixtures (#1000).
 */
const meta: Meta<typeof MealDetailPage> = {
  title: 'Pages/MealDetailPage',
  component: MealDetailPage,
};

export default meta;
type Story = StoryObj<typeof MealDetailPage>;

const fixture = mealDetailFixture;

export const Default: Story = {
  render: () => (
    <MealDetailPage
      footer={eciperayFooterFixture}
      title={fixture.title}
      notes={fixture.notes}
      nutritionLabel={fixture.nutritionLabel}
      members={fixture.members}
      cookHref="/meals/sunday-chicken-dinner/cook"
      editHref="/meals/sunday-chicken-dinner/edit"
    />
  ),
};

export const Loading: Story = {
  render: () => (
    <MealDetailPage
      footer={eciperayFooterFixture}
      title={fixture.title}
      members={[]}
      cookHref="/meals/sunday-chicken-dinner/cook"
      editHref="/meals/sunday-chicken-dinner/edit"
      loading
    />
  ),
};

export const WithDirectIngredients: Story = {
  render: () => (
    <MealDetailPage
      footer={eciperayFooterFixture}
      title={fixture.title}
      notes={fixture.notes}
      nutritionLabel={fixture.nutritionLabel}
      members={fixture.members}
      ingredients={fixture.ingredients}
      cookHref="/meals/sunday-chicken-dinner/cook"
      editHref="/meals/sunday-chicken-dinner/edit"
    />
  ),
};

export const NoNotesOrNutrition: Story = {
  render: () => (
    <MealDetailPage
      footer={eciperayFooterFixture}
      title={fixture.title}
      members={fixture.members.slice(0, 1)}
      cookHref="/meals/sunday-chicken-dinner/cook"
      editHref="/meals/sunday-chicken-dinner/edit"
    />
  ),
};
