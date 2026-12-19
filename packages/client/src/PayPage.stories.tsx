import type {Meta, StoryObj} from '@storybook/react-vite';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {PayPage} from './PayPage.js';

/**
 * Stories for the migrated PayPage (#1015, DS #1137), adapted from
 * spudly/design-system `main` (src/pages/eciperay/PayPage.stories.tsx) beside
 * the page copy; they run in the web host's Storybook (#991), which globs
 * @eciperay/client stories since the pages moved there (#1033).
 */
/**
 * The DS stories' five states carry over unchanged — Opening, Closed,
 * ErrorState, NeedsTransaction, and Unconfigured — because the page is fully
 * controlled: the status, the retry intent, and the home href/label are
 * story-supplied data, exactly as web's route page supplies them from the
 * provider session.
 */
/**
 * Adaptations: the DS theme global is dropped (host stories carry no theme
 * global), and the footer fixture is the host's existing copy in
 * feedbackFixtures (#1000).
 */
const meta: Meta<typeof PayPage> = {
  title: 'Pages/PayPage',
  component: PayPage,
};

export default meta;
type Story = StoryObj<typeof PayPage>;

const noop = () => {
  /* noop */
};

export const Opening: Story = {
  render: () => (
    <>
      <PayPage footer={eciperayFooterFixture} status="opening" />
    </>
  ),
};

export const Closed: Story = {
  render: () => (
    <>
      <PayPage
        footer={eciperayFooterFixture}
        status="closed"
        onRetryPress={noop}
      />
    </>
  ),
};

export const ErrorState: Story = {
  render: () => (
    <>
      <PayPage
        footer={eciperayFooterFixture}
        status="error"
        onRetryPress={noop}
      />
    </>
  ),
};

export const NeedsTransaction: Story = {
  render: () => (
    <>
      <PayPage
        footer={eciperayFooterFixture}
        status="needs-transaction"
        homeHref="/"
        homeLabel="Go to Eciperay home"
      />
    </>
  ),
};

export const Unconfigured: Story = {
  render: () => (
    <>
      <PayPage
        footer={eciperayFooterFixture}
        status="unconfigured"
        homeHref="/"
        homeLabel="Go to Eciperay home"
      />
    </>
  ),
};
