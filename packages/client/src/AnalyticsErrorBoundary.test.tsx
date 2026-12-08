import {render, screen} from '@testing-library/react';

import {AnalyticsProvider} from './AnalyticsProvider.js';
import {AnalyticsErrorBoundaryProvider} from './AnalyticsErrorBoundary.js';
import {
  createAnalytics,
  createNoopAnalyticsAdapter,
} from './createAnalytics.js';

const Broken = () => {
  throw new Error('render failed');
};

const silenceConsoleError = () =>
  jest.spyOn(console, 'error').mockImplementation(() => {
    // Swallow React's render-error output for this test.
  });

describe('AnalyticsErrorBoundaryProvider', () => {
  test('captures render errors through analytics', () => {
    const captureException = jest.fn();
    const consoleError = silenceConsoleError();
    const analytics = createAnalytics(
      {...createNoopAnalyticsAdapter(), captureException},
      'web',
    );
    const fallbackLabel = 'fallback';

    render(
      <AnalyticsProvider analytics={analytics}>
        <AnalyticsErrorBoundaryProvider fallback={<div>{fallbackLabel}</div>}>
          <Broken />
        </AnalyticsErrorBoundaryProvider>
      </AnalyticsProvider>,
    );

    expect(screen.getByText('fallback')).toBeTruthy();
    expect(captureException).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  test('renders nothing when no fallback is provided', () => {
    const consoleError = silenceConsoleError();
    const analytics = createAnalytics(createNoopAnalyticsAdapter(), 'web');

    const {container} = render(
      <AnalyticsProvider analytics={analytics}>
        <AnalyticsErrorBoundaryProvider>
          <Broken />
        </AnalyticsErrorBoundaryProvider>
      </AnalyticsProvider>,
    );

    expect(container.firstChild).toBeNull();
    consoleError.mockRestore();
  });
});
