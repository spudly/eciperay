import {screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {vi} from 'vitest';

import {FeedbackPreferenceProvider} from '@eciperay/client';

import {renderWithProviders} from '../test/testUtils.js';

import {ConsentPreferencesHost} from './ConsentPreferencesHost.js';

const {mockEnablePostHog, mockDisablePostHog, mockIdentify} = vi.hoisted(
  () => ({
    mockEnablePostHog: vi.fn(),
    mockDisablePostHog: vi.fn(),
    mockIdentify: vi.fn(),
  }),
);

vi.mock('../lib/analytics.js', () => ({
  analytics: {identifyUser: mockIdentify},
  enablePostHog: () => mockEnablePostHog(),
  disablePostHog: () => mockDisablePostHog(),
}));

describe('ConsentPreferencesHost', () => {
  beforeEach(() => {
    localStorage.clear();
    mockEnablePostHog.mockClear();
    mockDisablePostHog.mockClear();
    mockIdentify.mockClear();
  });

  test('shows the undecided state on a fresh browser', async () => {
    await renderWithProviders(<ConsentPreferencesHost />, {withAuth: false});
    expect(
      screen.getByText(/Your current choice: Not set/),
    ).toBeInTheDocument();
  });

  test('shows the page-unique copy from the Lingui catalog (#465)', async () => {
    await renderWithProviders(<ConsentPreferencesHost />, {withAuth: false});
    expect(
      screen.getByText(/Eciperay uses cookies and product analytics/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Withdrawing consent removes your stored choice/),
    ).toBeInTheDocument();
  });

  test('accept stores the choice and enables PostHog immediately', async () => {
    await renderWithProviders(<ConsentPreferencesHost />, {withAuth: false});
    await userEvent.click(screen.getByRole('button', {name: 'Accept'}));
    expect(localStorage.getItem('eciperay.analyticsConsent')).toBe('accepted');
    expect(mockEnablePostHog).toHaveBeenCalled();
    expect(
      screen.getByText(/Your current choice: Accepted/),
    ).toBeInTheDocument();
  });

  test('accept identifies the signed-in user (#408)', async () => {
    // With auth (the render default), the mocked Supabase session is
    // present, so accepting must also identify the analytics user —
    // the signed-out accept tests above never reach that call.
    await renderWithProviders(<ConsentPreferencesHost />);
    await userEvent.click(screen.getByRole('button', {name: 'Accept'}));
    expect(mockEnablePostHog).toHaveBeenCalled();
    expect(mockIdentify).toHaveBeenCalledWith('user-1', {
      email: 'test@example.com',
    });
    expect(localStorage.getItem('eciperay.analyticsConsent')).toBe('accepted');
  });

  test('decline stores the choice and disables PostHog immediately', async () => {
    localStorage.setItem('eciperay.analyticsConsent', 'accepted');
    await renderWithProviders(<ConsentPreferencesHost />, {withAuth: false});
    await userEvent.click(screen.getByRole('button', {name: 'Decline'}));
    expect(localStorage.getItem('eciperay.analyticsConsent')).toBe('declined');
    expect(mockDisablePostHog).toHaveBeenCalled();
    expect(
      screen.getByText(/Your current choice: Declined/),
    ).toBeInTheDocument();
  });

  test('declining forces the feedback shortcut preference off (#256)', async () => {
    localStorage.setItem('eciperay.feedbackShortcutEnabled', 'true');
    await renderWithProviders(
      <FeedbackPreferenceProvider initialEnabled>
        <ConsentPreferencesHost />
      </FeedbackPreferenceProvider>,
      {withAuth: false},
    );
    await userEvent.click(screen.getByRole('button', {name: 'Decline'}));
    expect(localStorage.getItem('eciperay.feedbackShortcutEnabled')).toBeNull();
  });

  test('withdrawing forces the feedback shortcut preference off (#256)', async () => {
    localStorage.setItem('eciperay.analyticsConsent', 'accepted');
    localStorage.setItem('eciperay.feedbackShortcutEnabled', 'true');
    await renderWithProviders(
      <FeedbackPreferenceProvider initialEnabled>
        <ConsentPreferencesHost />
      </FeedbackPreferenceProvider>,
      {withAuth: false},
    );
    await userEvent.click(screen.getByRole('button', {name: 'Withdraw'}));
    expect(localStorage.getItem('eciperay.feedbackShortcutEnabled')).toBeNull();
  });

  test('declining clears a stale stored shortcut preference this tab never saw (#256)', async () => {
    // This tab's provider mounted disabled, but another tab enabled
    // the shortcut afterwards: the stored preference is 'true' while
    // this tab's state says off. The decline write must be
    // unconditional — gated on this tab's state, it would skip the
    // write and leave the stored preference on.
    localStorage.setItem('eciperay.feedbackShortcutEnabled', 'true');
    await renderWithProviders(
      <FeedbackPreferenceProvider initialEnabled={false}>
        <ConsentPreferencesHost />
      </FeedbackPreferenceProvider>,
      {withAuth: false},
    );
    await userEvent.click(screen.getByRole('button', {name: 'Decline'}));
    expect(localStorage.getItem('eciperay.feedbackShortcutEnabled')).toBeNull();
  });

  test('withdrawing clears a stale stored shortcut preference this tab never saw (#256)', async () => {
    localStorage.setItem('eciperay.analyticsConsent', 'accepted');
    localStorage.setItem('eciperay.feedbackShortcutEnabled', 'true');
    await renderWithProviders(
      <FeedbackPreferenceProvider initialEnabled={false}>
        <ConsentPreferencesHost />
      </FeedbackPreferenceProvider>,
      {withAuth: false},
    );
    await userEvent.click(screen.getByRole('button', {name: 'Withdraw'}));
    expect(localStorage.getItem('eciperay.feedbackShortcutEnabled')).toBeNull();
  });

  test('withdraw clears the stored choice and disables PostHog', async () => {
    localStorage.setItem('eciperay.analyticsConsent', 'accepted');
    await renderWithProviders(<ConsentPreferencesHost />, {withAuth: false});
    await userEvent.click(screen.getByRole('button', {name: 'Withdraw'}));
    expect(localStorage.getItem('eciperay.analyticsConsent')).toBeNull();
    expect(mockDisablePostHog).toHaveBeenCalled();
    expect(
      screen.getByText(/Your current choice: Not set/),
    ).toBeInTheDocument();
  });
});
