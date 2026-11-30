import {FeedbackPreferenceContextProvider} from '@eciperay/client';
import {renderHook} from '@testing-library/react-native';
import React from 'react';
import type {ReactNode} from 'react';

import {useFeedbackPreferenceProps} from './FeedbackPreferenceSection';

jest.mock('../../lib/env', () => ({POSTHOG_KEY: 'phc_test'}));

// DS 14.1: the section is a hook returning ProfilePage's
// feedbackPreferenceSection data prop, so the tests pin the
// view-model: the enabled state crosses from the feedback-preference
// context, toggles report through setEnabled, and no consent props
// are supplied at all (the app has no consent state — DS #890).
describe('useFeedbackPreferenceProps', () => {
  test('props reflect the context state and report toggles', async () => {
    const setEnabled = jest.fn();
    const wrapper = ({children}: {children: ReactNode}) => (
      <FeedbackPreferenceContextProvider
        enabled={false}
        setEnabled={setEnabled}
      >
        {children}
      </FeedbackPreferenceContextProvider>
    );
    const {result} = await renderHook(() => useFeedbackPreferenceProps(), {wrapper});

    expect(result.current.shortcutEnabled).toBe(false);
    expect(result.current.shortcutLabel).toBe('Show feedback shortcut');
    expect(result.current.shortcutUnavailable).toBe(false);
    expect(result.current.unavailableHint).toBeNull();

    result.current.onShortcutEnabledChange(true);
    expect(setEnabled).toHaveBeenCalledWith(true);
  });

  test('passes no consent props', async () => {
    const wrapper = ({children}: {children: ReactNode}) => (
      <FeedbackPreferenceContextProvider
        enabled
        setEnabled={jest.fn()}
      >
        {children}
      </FeedbackPreferenceContextProvider>
    );
    const {result} = await renderHook(() => useFeedbackPreferenceProps(), {wrapper});

    expect(result.current.shortcutEnabled).toBe(true);
    expect('consent' in result.current).toBe(false);
  });
});
