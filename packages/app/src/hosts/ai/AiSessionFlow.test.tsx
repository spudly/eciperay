import React from 'react';
import {fireEvent, waitFor} from '@testing-library/react-native';

import {renderWithProviders} from '../../__tests__/testUtils';

import {
  AiSessionFlow,
  type AiSessionFlowApi,
  type AiSessionFlowConfig,
} from './AiSessionFlow';

const config: AiSessionFlowConfig = {
  title: 'Generate recipe',
  intro: 'Describe the recipe you want.',
  promptPlaceholder: 'e.g. orange chicken',
  startLabel: 'Start planning',
  startPendingLabel: 'Planning…',
  previewTitle: 'Preview',
  finalizeLabel: 'Save recipe',
  finalizePendingLabel: 'Saving…',
  phaseLabel: phase => `Phase: ${phase}`,
};

const session = {
  id: 'session-1',
  phase: 'planning' as const,
  messages: [
    {role: 'user' as const, content: 'orange chicken'},
    {role: 'assistant' as const, content: 'Plan for orange chicken'},
  ],
  proposedRecipe: null,
};

describe('AiSessionFlow', () => {
  const onEmptyCancel = jest.fn();
  const onFinalizeSuccess = jest.fn();
  const onCancelSuccess = jest.fn();

  const api: AiSessionFlowApi = {
    start: jest.fn(),
    sendMessage: jest.fn(),
    approvePlan: jest.fn(),
    finalize: jest.fn(),
    cancel: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('starts a session from the prompt', async () => {
    (api.start as jest.Mock).mockResolvedValue({session});
    const {getByPlaceholderText, getByText, findByText} =
      await renderWithProviders(
        <AiSessionFlow
          config={config}
          api={api}
          onEmptyCancel={onEmptyCancel}
          onFinalizeSuccess={onFinalizeSuccess}
          onCancelSuccess={onCancelSuccess}
        />,
      );
    await fireEvent.changeText(
      getByPlaceholderText('e.g. orange chicken'),
      'orange chicken like panda express',
    );
    await fireEvent.press(getByText('Start planning'));
    await waitFor(() => {
      expect(api.start).toHaveBeenCalledWith(
        'orange chicken like panda express',
      );
    });
    expect(await findByText('Plan for orange chicken')).toBeTruthy();
  });

  const renderStartedSession = async () => {
    (api.start as jest.Mock).mockResolvedValue({session});
    const rendered = await renderWithProviders(
      <AiSessionFlow
        config={config}
        api={api}
        onEmptyCancel={onEmptyCancel}
        onFinalizeSuccess={onFinalizeSuccess}
        onCancelSuccess={onCancelSuccess}
      />,
    );
    await fireEvent.changeText(
      rendered.getByPlaceholderText('e.g. orange chicken'),
      'orange chicken',
    );
    await fireEvent.press(rendered.getByText('Start planning'));
    await rendered.findByText('Plan for orange chicken');
    return rendered;
  };

  test('sends a follow-up message and approves the plan', async () => {
    (api.sendMessage as jest.Mock).mockResolvedValue({session});
    (api.approvePlan as jest.Mock).mockResolvedValue({
      session: {...session, phase: 'plan_approved'},
    });
    const {getByPlaceholderText, getByText} = await renderStartedSession();
    await fireEvent.changeText(
      getByPlaceholderText('Ask for changes to the plan…'),
      '  make it spicier  ',
    );
    await fireEvent.press(getByText('Refine plan'));
    await waitFor(() => {
      expect(api.sendMessage).toHaveBeenCalledWith(
        'session-1',
        'make it spicier',
      );
    });
    await fireEvent.press(getByText('Approve plan'));
    await waitFor(() => {
      expect(api.approvePlan).toHaveBeenCalledWith('session-1');
    });
  });

  test('cancels an active session', async () => {
    (api.cancel as jest.Mock).mockResolvedValue({});
    const {getByText} = await renderStartedSession();
    await fireEvent.press(getByText('Cancel session'));
    await waitFor(() => {
      expect(api.cancel).toHaveBeenCalledWith('session-1');
      expect(onCancelSuccess).toHaveBeenCalled();
    });
  });

  test('finalizes from the preview once the plan is approved', async () => {
    (api.approvePlan as jest.Mock).mockResolvedValue({
      session: {
        ...session,
        phase: 'preview_ready',
        proposedRecipe: {
          title: 'Orange Chicken',
          servings: 4,
          ingredients: [],
          instructions: [],
          tagIds: [],
        },
      },
    });
    (api.finalize as jest.Mock).mockResolvedValue({recipeId: 'recipe-1'});
    const {getByText, findByText} = await renderStartedSession();
    await fireEvent.press(getByText('Approve plan'));
    expect(await findByText('Orange Chicken')).toBeTruthy();
    await fireEvent.press(getByText('Save recipe'));
    await waitFor(() => {
      expect(api.finalize).toHaveBeenCalledWith('session-1');
      expect(onFinalizeSuccess).toHaveBeenCalledWith({recipeId: 'recipe-1'});
    });
  });

  test('calls onEmptyCancel when cancel is pressed without a session', async () => {
    const {getByText} = await renderWithProviders(
      <AiSessionFlow
        config={config}
        api={api}
        onEmptyCancel={onEmptyCancel}
        onFinalizeSuccess={onFinalizeSuccess}
        onCancelSuccess={onCancelSuccess}
      />,
    );
    await fireEvent.press(getByText('Cancel'));
    expect(onEmptyCancel).toHaveBeenCalled();
  });
});
