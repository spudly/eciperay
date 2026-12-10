import {screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {vi} from 'vitest';

import {renderWithProviders} from '../test/testUtils.js';

import {ConsentPreferencesPage} from './ConsentPreferencesPage.js';

const noopHandlers = {
  onAccept: () => {},
  onDecline: () => {},
  onWithdraw: () => {},
};

// Dedicated tests for the migrated ConsentPreferencesPage host
// module (#996, DS #1137; per DS #1103 the page has its own test
// file and its own story file, no aggregate files), adapted from
// the DS page's voice test: the page renders its copy and defaults
// from the voice object (the host voice's consentPreferencesPage
// title is "Privacy choices"), the current-choice line follows the
// recorded choice, a caller description/hint wins over the voice
// defaults, and the three actions report their intents. The
// consent record and its side effects stay covered by
// ConsentPreferencesHost's tests.
describe('ConsentPreferencesPage', () => {
  test('renders its title and defaults from the voice object', async () => {
    await renderWithProviders(
      <ConsentPreferencesPage currentChoice={null} {...noopHandlers} />,
    );
    expect(screen.getByText('Privacy choices')).toBeInTheDocument();
    expect(
      screen.getByText(/We use privacy-respecting analytics/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Withdrawing consent removes your previous choice/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Your current choice: Not set/),
    ).toBeInTheDocument();
  });

  test('renders the accepted and declined choice labels', async () => {
    await renderWithProviders(
      <ConsentPreferencesPage currentChoice="accepted" {...noopHandlers} />,
    );
    expect(
      screen.getByText(/Your current choice: Accepted/),
    ).toBeInTheDocument();
  });

  test('a caller description and hint win over the voice defaults', async () => {
    await renderWithProviders(
      <ConsentPreferencesPage
        currentChoice="declined"
        description="Caller description"
        hint="Caller hint"
        {...noopHandlers}
      />,
    );
    expect(
      screen.getByText(/Your current choice: Declined/),
    ).toBeInTheDocument();
    expect(screen.getByText('Caller description')).toBeInTheDocument();
    expect(screen.getByText('Caller hint')).toBeInTheDocument();
    expect(
      screen.queryByText(/We use privacy-respecting analytics/),
    ).not.toBeInTheDocument();
  });

  test('the three actions report their intents', async () => {
    const onAccept = vi.fn();
    const onDecline = vi.fn();
    const onWithdraw = vi.fn();
    await renderWithProviders(
      <ConsentPreferencesPage
        currentChoice={null}
        onAccept={onAccept}
        onDecline={onDecline}
        onWithdraw={onWithdraw}
      />,
    );
    await userEvent.click(screen.getByRole('button', {name: 'Accept'}));
    await userEvent.click(screen.getByRole('button', {name: 'Decline'}));
    await userEvent.click(screen.getByRole('button', {name: 'Withdraw'}));
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onDecline).toHaveBeenCalledTimes(1);
    expect(onWithdraw).toHaveBeenCalledTimes(1);
  });
});
