import {createContext, useContext} from 'react';

export type FeedbackPreferenceContextValue = {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
};

export const FeedbackPreferenceContext =
  createContext<FeedbackPreferenceContextValue | null>(null);

export const useFeedbackShortcutEnabled =
  (): FeedbackPreferenceContextValue => {
    const context = useContext(FeedbackPreferenceContext);
    if (!context) {
      throw new Error(
        'useFeedbackShortcutEnabled must be used within FeedbackPreferenceProvider',
      );
    }
    return context;
  };
