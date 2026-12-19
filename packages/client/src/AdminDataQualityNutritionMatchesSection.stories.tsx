import type {Meta, StoryObj} from '@storybook/react-vite';

import {adminDataQualityNutritionMatchesFixture} from './adminDataQualityFixtures.js';
import {AdminDataQualityNutritionMatchesSection} from './AdminDataQualityNutritionMatchesSection.js';

/**
 * Stories for AdminDataQualityNutritionMatchesSection (#1128 tranche 2
 * backfill): the admin data-quality section listing ingredients on
 * AI-estimated nutrition values with the source candidates proposed to
 * replace them (#1051). They run in the web host's Storybook, which
 * globs @eciperay/client stories since #1033.
 */
const meta: Meta<typeof AdminDataQualityNutritionMatchesSection> = {
  title: 'Sections/AdminDataQualityNutritionMatchesSection',
  component: AdminDataQualityNutritionMatchesSection,
};

export default meta;
type Story = StoryObj<typeof AdminDataQualityNutritionMatchesSection>;

const noop = () => {
  /* noop */
};

export const WithMatches: Story = {
  args: {
    matches: adminDataQualityNutritionMatchesFixture,
    confirmingId: null,
    rejectingId: null,
    onConfirm: noop,
    onReject: noop,
  },
};

export const Confirming: Story = {
  args: {
    matches: adminDataQualityNutritionMatchesFixture,
    confirmingId: 'nutrition-1',
    rejectingId: null,
    onConfirm: noop,
    onReject: noop,
  },
};

export const Empty: Story = {
  args: {
    matches: [],
    confirmingId: null,
    rejectingId: null,
    onConfirm: noop,
    onReject: noop,
  },
};
