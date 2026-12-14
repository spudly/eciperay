import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './feedbackFixtures.js';
import {PayPage} from './PayPage.js';

// jsdom has no Web Animations API: Tamagui's Spinner (rendered by
// the page's opening state) calls svg.animate() on mount and
// throws without this stub (the AdminDataQualityPage test's
// precedent for the same stub).
Element.prototype.animate = () =>
  ({
    cancel: () => {
      /* noop */
    },
    finish: () => {
      /* noop */
    },
    pause: () => {
      /* noop */
    },
    play: () => {
      /* noop */
    },
    finished: Promise.resolve(),
  }) as unknown as Animation;

// Dedicated tests for the migrated PayPage host module
// (#1015, DS #1137; per DS #1103 the page has its own test
// file): the host module renders the DS page view with the
// props passed straight through, pinning the DS coverage —
// its per-module voice test (PayPage.test.ts) and its manual
// test steps (PayPage.test.steps.md) — through the
// delegation: the unconfigured copy, the needs-transaction
// title/body with the voice home default and a caller-passed
// home label winning over it, the opening spinner label and
// message with no action button, and the closed/error copy
// with their retry actions, the error body rendered as an
// alert. The provider session itself (Paddle initialization
// and checkout events) stays covered by web's PayPage test.
describe('PayPage', () => {
  test('renders the unconfigured copy from the voice object', async () => {
    await renderWithProviders(<PayPage status="unconfigured" />);
    expect(screen.getByText('Complete your purchase')).toBeInTheDocument();
    expect(
      screen.getByText(
        "Checkout isn't configured yet, so there's nothing to pay for here.",
      ),
    ).toBeInTheDocument();
  });

  test('renders the needs-transaction copy and the voice home default', async () => {
    await renderWithProviders(
      <PayPage status="needs-transaction" homeHref="/home" />,
    );
    expect(screen.getByText('Checkout')).toBeInTheDocument();
    expect(
      screen.getByText(/This page completes a purchase started somewhere else/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {name: 'Go to home'}),
    ).toBeInTheDocument();
  });

  test('a caller-passed home label wins over the voice default', async () => {
    await renderWithProviders(
      <PayPage
        status="needs-transaction"
        homeHref="/home"
        homeLabel="Caller home"
      />,
    );
    expect(
      screen.getByRole('link', {name: 'Caller home'}),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', {name: 'Go to home'})).toBeNull();
  });

  test('renders the opening spinner label and message with no action', async () => {
    await renderWithProviders(<PayPage status="opening" />);
    expect(
      screen.getByText('Opening the secure payment window…'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  test('renders the closed copy with its reopen action', async () => {
    const onRetryPress = jest.fn();
    await renderWithProviders(
      <PayPage status="closed" onRetryPress={onRetryPress} />,
    );
    expect(
      screen.getByText(
        'The payment window was closed before the purchase finished.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Reopen checkout'}));
    expect(onRetryPress).toHaveBeenCalledTimes(1);
  });

  test('renders the error copy as an alert with its retry action', async () => {
    const onRetryPress = jest.fn();
    await renderWithProviders(
      <PayPage status="error" onRetryPress={onRetryPress} />,
    );
    expect(
      screen.getByText(
        "The payment window couldn't be opened. Check your connection and try again.",
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
    expect(onRetryPress).toHaveBeenCalledTimes(1);
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <PayPage status="unconfigured" footer={eciperayFooterFixture} />,
    );
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });
});
