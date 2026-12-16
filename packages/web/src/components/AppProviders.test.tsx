import {
  createAnalytics,
  createNoopAnalyticsAdapter,
  useAnalytics,
  type AnalyticsClient,
} from '@eciperay/client';
import {screen} from '@testing-library/react';

import {createI18n} from '../i18n/i18n.js';
import {feedbackShortcutStorage} from '../lib/feedbackShortcutStorage.js';
import {supabase} from '../lib/supabase.js';
import {makeQueryClient, renderWithProviders} from '../test/testUtils.js';

import {AppProviders} from './AppProviders.js';

const testAnalytics = createAnalytics(createNoopAnalyticsAdapter(), 'web');

describe('AppProviders', () => {
  test('renders children inside the provider stack with the given instances', async () => {
    let seenAnalytics: AnalyticsClient | undefined;
    const Probe = () => {
      seenAnalytics = useAnalytics();
      return <div>Probe child</div>;
    };

    await renderWithProviders(
      <AppProviders
        analytics={testAnalytics}
        feedbackStorage={feedbackShortcutStorage}
        i18n={createI18n('en-US')}
        queryClient={makeQueryClient()}
        supabase={supabase}
      >
        <Probe />
      </AppProviders>,
    );

    expect(screen.getByText('Probe child')).toBeInTheDocument();
    expect(seenAnalytics).toBe(testAnalytics);
  });

  test('renders children when the optional props are omitted', async () => {
    await renderWithProviders(
      <AppProviders
        analytics={testAnalytics}
        i18n={createI18n('en-US')}
        queryClient={makeQueryClient()}
        supabase={supabase}
      >
        <div>Optional-free child</div>
      </AppProviders>,
    );

    expect(screen.getByText('Optional-free child')).toBeInTheDocument();
  });
});
