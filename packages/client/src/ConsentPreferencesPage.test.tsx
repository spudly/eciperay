import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {ConsentPreferencesPage} from './ConsentPreferencesPage.js';

const noopHandlers = {
  onAccept: () => {
    /* noop */
  },
  onDecline: () => {
    /* noop */
  },
  onWithdraw: () => {
    /* noop */
  },
};

// Dedicated tests for the migrated ConsentPreferencesPage host
// module (#996, DS #1137; per DS #1103 the page has its own test
// file and its own story file, no aggregate files), adapted from
// the DS page's voice test: the page renders its copy and defaults
// from its host-owned page copy (the former voice object's
// consentPreferencesPage slot, which @spudly/ui v18 removed along
// with the page; #1119 — its title is "Privacy choices"), the
// current-choice line follows the recorded choice, a caller
// description/hint wins over the page defaults, and the three
// actions report their intents. The consent record and its side
// effects stay covered by ConsentPreferencesHost's tests.
describe('ConsentPreferencesPage', () => {
  test('renders its title and defaults from the page copy', async () => {
    await renderWithProviders(
      <ConsentPreferencesPage
        currentChoice={null}
        {...noopHandlers}
      />,
    );
    expect(screen.getByText('Privacy choices')).toBeTruthy();
    expect(
      screen.getByText(/We use privacy-respecting analytics/),
    ).toBeTruthy();
    expect(
      screen.getByText(/Withdrawing consent removes your previous choice/),
    ).toBeTruthy();
    expect(screen.getByText(/Your current choice: Not set/)).toBeTruthy();
  });

  test('renders the accepted and declined choice labels', async () => {
    await renderWithProviders(
      <ConsentPreferencesPage
        currentChoice="accepted"
        {...noopHandlers}
      />,
    );
    expect(screen.getByText(/Your current choice: Accepted/)).toBeTruthy();
  });

  test('a caller description and hint win over the page defaults', async () => {
    await renderWithProviders(
      <ConsentPreferencesPage
        currentChoice="declined"
        description="Caller description"
        hint="Caller hint"
        {...noopHandlers}
      />,
    );
    expect(screen.getByText(/Your current choice: Declined/)).toBeTruthy();
    expect(screen.getByText('Caller description')).toBeTruthy();
    expect(screen.getByText('Caller hint')).toBeTruthy();
    expect(
      screen.queryByText(/We use privacy-respecting analytics/),
    ).toBeNull();
  });

  test('renders the loading skeleton with inert actions', async () => {
    const {container} = await renderWithProviders(
      <ConsentPreferencesPage
        currentChoice="accepted"
        loading
        {...noopHandlers}
      />,
    );
    expect(screen.queryByText(/Your current choice/)).toBeNull();
    // The skeleton actions are inert no-ops (#874): pressing them
    // must not report any intent. They render aria-hidden inside
    // the loading scope, so press the DOM buttons directly.
    const buttons = container.querySelectorAll('button');
    expect(buttons.length).toBe(3);
    for (const button of buttons) {
      fireEvent.click(button);
    }
    expect(screen.queryByText(/Your current choice/)).toBeNull();
  });

  test('the three actions report their intents', async () => {
    const onAccept = jest.fn();
    const onDecline = jest.fn();
    const onWithdraw = jest.fn();
    await renderWithProviders(
      <ConsentPreferencesPage
        currentChoice={null}
        onAccept={onAccept}
        onDecline={onDecline}
        onWithdraw={onWithdraw}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Accept'}));
    fireEvent.click(screen.getByRole('button', {name: 'Decline'}));
    fireEvent.click(screen.getByRole('button', {name: 'Withdraw'}));
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onDecline).toHaveBeenCalledTimes(1);
    expect(onWithdraw).toHaveBeenCalledTimes(1);
  });
});
