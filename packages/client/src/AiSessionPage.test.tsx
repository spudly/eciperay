import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {
  aiSessionGenerateConfigFixture,
  aiSessionPlanningFixture,
  aiSessionPreviewFixture,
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
    expect(screen.getByRole('heading', {name: 'Generate'})).toBeTruthy();
    expect(
      screen.getByPlaceholderText('e.g. A cozy vegetarian dinner for four…'),
    ).toBeTruthy();
    expect(screen.getByRole('button', {name: 'Start planning'})).toBeTruthy();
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
  test('renders the loading skeleton with no controls', async () => {
    await renderWithProviders(
      <AiSessionPage
        config={aiSessionGenerateConfigFixture}
        session={null}
        prompt=""
        followUp=""
        busy={false}
        loading
        {...noopHandlers}
      />,
    );
    expect(screen.queryByRole('button', {name: 'Start planning'})).toBeNull();
    expect(
      screen.queryByPlaceholderText('e.g. A cozy vegetarian dinner for four…'),
    ).toBeNull();
  });

  test('start view reports start and empty-cancel intents and shows its error', async () => {
    const onStart = jest.fn();
    const onEmptyCancel = jest.fn();
    await renderWithProviders(
      <AiSessionPage
        config={aiSessionGenerateConfigFixture}
        session={null}
        prompt="A cozy dinner"
        followUp=""
        busy={false}
        error="The session could not be started."
        onStart={onStart}
        onEmptyCancel={onEmptyCancel}
        onPromptChange={noopHandlers.onPromptChange}
        onFollowUpChange={noopHandlers.onFollowUpChange}
        onSendMessage={noopHandlers.onSendMessage}
        onApprovePlan={noopHandlers.onApprovePlan}
        onFinalize={noopHandlers.onFinalize}
        onCancel={noopHandlers.onCancel}
      />,
    );
    expect(screen.getByText('The session could not be started.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
    expect(onEmptyCancel).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', {name: 'Start planning'}));
    expect(onStart).toHaveBeenCalledWith('A cozy dinner');
  });

  test('start view shows the pending start label while starting', async () => {
    await renderWithProviders(
      <AiSessionPage
        config={aiSessionGenerateConfigFixture}
        session={null}
        prompt=""
        followUp=""
        busy
        startPending
        {...noopHandlers}
      />,
    );
    expect(screen.getByRole('button', {name: 'Starting…'})).toBeTruthy();
  });

  test('planning view reports refine, approve, and cancel intents', async () => {
    const onSendMessage = jest.fn();
    const onApprovePlan = jest.fn();
    const onCancel = jest.fn();
    await renderWithProviders(
      <AiSessionPage
        config={aiSessionGenerateConfigFixture}
        session={aiSessionPlanningFixture}
        prompt=""
        followUp="Make it spicier"
        busy={false}
        onSendMessage={onSendMessage}
        onApprovePlan={onApprovePlan}
        onCancel={onCancel}
        onPromptChange={noopHandlers.onPromptChange}
        onFollowUpChange={noopHandlers.onFollowUpChange}
        onStart={noopHandlers.onStart}
        onFinalize={noopHandlers.onFinalize}
        onEmptyCancel={noopHandlers.onEmptyCancel}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Refine plan'}));
    expect(onSendMessage).toHaveBeenCalledWith('Make it spicier');
    fireEvent.click(screen.getByRole('button', {name: 'Approve plan'}));
    expect(onApprovePlan).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', {name: 'Cancel session'}));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('planning view shows the pending approve label while approving', async () => {
    await renderWithProviders(
      <AiSessionPage
        config={aiSessionGenerateConfigFixture}
        session={aiSessionPlanningFixture}
        prompt=""
        followUp=""
        busy
        approvePending
        {...noopHandlers}
      />,
    );
    expect(
      screen.getByRole('button', {name: 'Building preview…'}),
    ).toBeTruthy();
  });

  test('preview view renders the recipe preview and reports finalize', async () => {
    const onFinalize = jest.fn();
    await renderWithProviders(
      <AiSessionPage
        config={aiSessionGenerateConfigFixture}
        session={aiSessionPreviewFixture}
        preview={{
          title: 'Creamy Mushroom Stroganoff',
          metaLabel: 'Serves 4 · 35 minutes',
          ingredients: ['12 oz egg noodles', '1 lb mushrooms'],
        }}
        prompt=""
        followUp=""
        busy={false}
        error="A preview error."
        onFinalize={onFinalize}
        onPromptChange={noopHandlers.onPromptChange}
        onFollowUpChange={noopHandlers.onFollowUpChange}
        onStart={noopHandlers.onStart}
        onSendMessage={noopHandlers.onSendMessage}
        onApprovePlan={noopHandlers.onApprovePlan}
        onCancel={noopHandlers.onCancel}
        onEmptyCancel={noopHandlers.onEmptyCancel}
      />,
    );
    expect(screen.getByText('Creamy Mushroom Stroganoff')).toBeTruthy();
    expect(screen.getByText('A preview error.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name: 'Save recipe'}));
    expect(onFinalize).toHaveBeenCalledTimes(1);
  });

  test('preview view shows the pending finalize label and hides cancel when the session cannot cancel', async () => {
    await renderWithProviders(
      <AiSessionPage
        config={aiSessionGenerateConfigFixture}
        session={{...aiSessionPreviewFixture, canCancel: false}}
        preview={{
          title: 'Creamy Mushroom Stroganoff',
          metaLabel: 'Serves 4 · 35 minutes',
          ingredients: ['12 oz egg noodles'],
        }}
        prompt=""
        followUp=""
        busy
        finalizePending
        {...noopHandlers}
      />,
    );
    expect(screen.getByRole('button', {name: 'Saving…'})).toBeTruthy();
    expect(screen.queryByRole('button', {name: 'Cancel session'})).toBeNull();
  });
});
