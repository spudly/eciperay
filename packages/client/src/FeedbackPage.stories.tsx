import type {Meta, StoryObj} from '@storybook/react-vite';
import type {ComponentProps} from 'react';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {FeedbackPage} from './FeedbackPage.js';

/**
 * Stories for the migrated FeedbackPage (#1000, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/FeedbackPage.stories.tsx) beside the page
 * copy; they run in the web host's Storybook (#991), which globs
 * @eciperay/client stories since the pages moved there (#1033).
 * The DS stories' three states carry over unchanged — the form,
 * the submitted thanks, and the form with a cancel action —
 * because the page is fully controlled: every field value and
 * intent is story-supplied data, exactly as a host supplies it.
 */
const meta: Meta<typeof FeedbackPage> = {
  title: 'Pages/FeedbackPage',
  component: FeedbackPage,
};

export default meta;
type Story = StoryObj<typeof FeedbackPage>;

type FeedbackProps = ComponentProps<typeof FeedbackPage>;

const baseFeedback: FeedbackProps = {
  footer: eciperayFooterFixture,
  message: "The shopping list didn't keep my checks after I closed the app.",
  onMessageChange: () => {
    /* noop */
  },
  replyEmail: 'cook@example.com',
  onReplyEmailChange: () => {
    /* noop */
  },
  isBug: true,
  onIsBugChange: () => {
    /* noop */
  },
  onSubmit: () => {
    /* noop */
  },
};

function feedbackStory(extra?: Partial<FeedbackProps>): Story {
  return {
    render: () => (
      <>
        <FeedbackPage {...baseFeedback} {...extra} />
      </>
    ),
  };
}

export const Form: Story = feedbackStory();

export const Submitted: Story = feedbackStory({
  message: '',
  replyEmail: '',
  isBug: false,
  submitted: true,
  onResetPress: () => {
    /* noop */
  },
});

export const FormWithCancel: Story = feedbackStory({
  onCancel: () => {
    /* noop */
  },
});
