import type {Meta, StoryObj} from '@storybook/react-vite';

import {
  aiSessionGenerateConfigFixture,
  aiSessionPlanningFixture,
  aiSessionPreviewFixture,
  eciperayFooterFixture,
} from './aiSessionFixtures.js';
import {AiSessionPage} from './AiSessionPage.js';

/**
 * Stories for the migrated AiSessionPage (#994, DS #1137), copied
 * from spudly/design-system `main` beside the page copy; they run
 * in the web host's Storybook (#991), which globs @eciperay/client
 * stories since the pages moved there (#1033).
 */
const meta: Meta<typeof AiSessionPage> = {
  title: 'Pages/AiSessionPage',
  component: AiSessionPage,
};

export default meta;
type Story = StoryObj<typeof AiSessionPage>;

const noopHandlers = {
  onPromptChange: () => {
    /* noop */
  },
  onFollowUpChange: () => {
    /* noop */
  },
  onStart: () => {
    /* noop */
  },
  onSendMessage: () => {
    /* noop */
  },
  onApprovePlan: () => {
    /* noop */
  },
  onFinalize: () => {
    /* noop */
  },
  onCancel: () => {
    /* noop */
  },
  onEmptyCancel: () => {
    /* noop */
  },
};

export const Start: Story = {
  render: () => (
    <>
      <AiSessionPage
        footer={eciperayFooterFixture}
        config={aiSessionGenerateConfigFixture}
        session={null}
        prompt="A cozy vegetarian dinner for four, something with mushrooms."
        followUp=""
        busy={false}
        {...noopHandlers}
      />
    </>
  ),
};

/** The loading state (#874): the start view's at-rest shape
 * as bones — the heading's title and intro lines, the prompt
 * area as one tall box, and the action row's button box —
 * while the session the page will start is still resolving. */
export const Loading: Story = {
  render: () => (
    <>
      <AiSessionPage
        footer={eciperayFooterFixture}
        config={aiSessionGenerateConfigFixture}
        session={null}
        prompt=""
        followUp=""
        busy={false}
        loading
        {...noopHandlers}
      />
    </>
  ),
};

export const Planning: Story = {
  render: () => (
    <>
      <AiSessionPage
        footer={eciperayFooterFixture}
        config={aiSessionGenerateConfigFixture}
        session={aiSessionPlanningFixture}
        prompt=""
        followUp="Make it spicier, and swap the noodles for rice."
        busy={false}
        {...noopHandlers}
      />
    </>
  ),
};

/**
 * The preview is data (#684): hosts pass their parsed recipe's
 * preview content and the page renders RecipePreviewView in
 * the card. The story's fixture is the parsed stroganoff.
 */
export const PreviewReady: Story = {
  render: () => (
    <>
      <AiSessionPage
        footer={eciperayFooterFixture}
        config={aiSessionGenerateConfigFixture}
        session={aiSessionPreviewFixture}
        preview={{
          title: 'Creamy Mushroom Stroganoff',
          metaLabel: 'Serves 4 · 35 minutes',
          ingredients: [
            '12 oz egg noodles',
            '1 lb mushrooms',
            '1 cup sour cream',
          ],
        }}
        prompt=""
        followUp=""
        busy={false}
        {...noopHandlers}
      />
    </>
  ),
};
