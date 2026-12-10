import type {Meta, StoryObj} from '@storybook/react-vite';

import {eciperayFooterFixture} from './editRecipeFixtures.js';
import {homeFixture} from './homeFixtures.js';
import {HomePage} from './HomePage.js';

/**
 * Stories for the migrated HomePage (#1001, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/HomePage.stories.tsx) beside the page
 * copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there
 * (#1033).
 *
 * Adaptations: the DS story's lead-image story uses the DS's
 * internal story-image fixture, so the host story supplies a
 * plain example image URL instead; and the DS LoadingOverlay
 * story, which composes the DS-internal SkeletonOverlayFrame
 * to verify the skeleton reproduces the loaded shape, has no
 * host equivalent and is not carried over — the Loading story
 * below covers the skeleton state. Footer ownership follows
 * the DS stories' rule: the OUTER page owns the one footer in
 * the composition.
 */
const meta: Meta<typeof HomePage> = {
  title: 'Pages/HomePage',
  component: HomePage,
};

export default meta;
type Story = StoryObj<typeof HomePage>;

const noop = () => {
  /* noop */
};

/**
 * Rows are the shared recipe rows (#657): the page renders them
 * itself from the item data — a rated recipe (pressable stars),
 * an unrated one (icon-only star), one with a thumbnail, and one
 * long title + long meta line (the cramped-layout regression
 * case from the old app-side card).
 */
const sampleRecipes = [
        {
          id: 'tuscan-chicken',
          href: '/recipes/tuscan-chicken',
          title: 'Tuscan Chicken',
          subtitle: '4 servings · 45 min',
          rating: 4,
        },
        {
          id: 'fudgy-brownies',
          href: '/recipes/fudgy-brownies',
          title: 'Fudgy Brownies',
          subtitle: '12 servings · 35 min',
        },
        {
          id: 'long-title',
          href: '/recipes/long-title',
          title:
            'Slow-Braised Tuscan White Bean and Tuscan Chicken Skillet with Crispy Sage',
          subtitle:
            '6 servings · 1 hr 20 min · braised · weeknight favorite with a very long meta line',
          rating: 5,
        },
      ];

export const WithRecipes: Story = {
  render: () => (
    <HomePage
      footer={eciperayFooterFixture}
      {...homeFixture}
      recipes={sampleRecipes}
      onLogCookPress={noop}
      browseHref="/recipes"
      addHref="/recipes/new"
      sharedWithMeHref="/shared-with-me"
    />
  ),
};

export const WithLeadImage: Story = {
  // Photography-led lead (#852): the host-supplied lead image
  // renders as the hero above the title; the secondary actions
  // render in the sage accent and one row carries the shared
  // badge in the accent tone.
  render: () => (
    <HomePage
      footer={eciperayFooterFixture}
      {...homeFixture}
      leadImageUrl="https://example.com/home-lead.jpg"
      leadImageAccessibilityLabel="A table of home-cooked dishes"
      recipes={[
        {
          id: 'tuscan-chicken',
          href: '/recipes/tuscan-chicken',
          title: 'Tuscan Chicken',
          subtitle: '4 servings · 45 min',
          rating: 4,
          badgeLabel: 'Shared with you',
          canLogCook: false,
        },
      ]}
      onLogCookPress={noop}
      browseHref="/recipes"
      addHref="/recipes/new"
      sharedWithMeHref="/shared-with-me"
    />
  ),
};

export const Empty: Story = {
  render: () => (
    <HomePage
      footer={eciperayFooterFixture}
      {...homeFixture}
      recipes={[]}
      browseHref="/recipes"
      addHref="/recipes/new"
      sharedWithMeHref="/shared-with-me"
    />
  ),
};

export const Loading: Story = {
  render: () => (
    <HomePage
      footer={eciperayFooterFixture}
      {...homeFixture}
      recipes={[]}
      loading
      browseHref="/recipes"
      addHref="/recipes/new"
      sharedWithMeHref="/shared-with-me"
    />
  ),
};

/**
 * The cook-log form open (#930): the host passes `cookLogForm`
 * data for the fixture's first row, and the page renders the
 * light RatingForm as that row's accessory, replacing its star
 * log-cook control — the #687 pattern from RecipesPage.
 */
export const WithCookLogForm: Story = {
  render: () => (
    <HomePage
      {...homeFixture}
      onLogCookPress={noop}
      cookLogForm={{
        recipeId: 'tuscan-chicken',
        onSubmit: noop,
        onSkip: noop,
        isPending: false,
      }}
      browseHref="/recipes"
      addHref="/recipes/new"
      sharedWithMeHref="/shared-with-me"
    />
  ),
};
