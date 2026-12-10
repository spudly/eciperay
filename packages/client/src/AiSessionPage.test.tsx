import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {
  aiSessionGenerateConfigFixture,
  aiSessionPlanningFixture,
} from './aiSessionFixtures.js';
import {AiSessionPage} from './AiSessionPage.js';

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

// Dedicated tests for the migrated AiSessionPage host module
// (#994, DS #1137; per DS #1103 the page has its own test file):
// the host module renders the DS page view with the props passed
// straight through — the start view from the config strings, and
// the planning view from the session view-model. The session
// state machine itself is covered by AiSessionHost's tests.
describe('AiSessionPage', () => {
  test('renders the start view from the config', async () => {
    await renderWithProviders(
      <AiSessionPage
        config={aiSessionGenerateConfigFixture}
        session={null}
        prompt=""
        followUp=""
        busy={false}
        {...noopHandlers}
      />,
    );
    expect(
      screen.getByRole('heading', {name: 'Generate'}),
    ).toBeTruthy();
    expect(
      screen.getByPlaceholderText(
        'e.g. A cozy vegetarian dinner for four…',
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {name: 'Start planning'}),
    ).toBeTruthy();
  });

  test('renders the planning session transcript and phase label', async () => {
    await renderWithProviders(
      <AiSessionPage
        config={aiSessionGenerateConfigFixture}
        session={aiSessionPlanningFixture}
        prompt=""
        followUp=""
        busy={false}
        {...noopHandlers}
      />,
    );
    expect(screen.getByText('Planning')).toBeTruthy();
    expect(
      screen.getByText(
        'A cozy vegetarian dinner for four, something with mushrooms.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(/creamy mushroom stroganoff over egg noodles/),
    ).toBeTruthy();
  });
});
