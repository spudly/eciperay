import {useMemo, type FC, type ReactNode} from 'react';

import {FeedbackPreferenceContext} from './feedbackPreferenceContext.js';

type FeedbackPreferenceContextProviderProps = {
  /** Content that can consume the feedback preference via context. */
  children: ReactNode;
  /** Whether the feedback shortcut preference is currently enabled. */
  enabled: boolean;
  /** Updates the feedback shortcut preference. */
  setEnabled: (enabled: boolean) => void;
};

export const FeedbackPreferenceContextProvider: FC<
  FeedbackPreferenceContextProviderProps
> = ({children, enabled, setEnabled}) => {
  const value = useMemo(() => ({enabled, setEnabled}), [enabled, setEnabled]);

  return (
    <FeedbackPreferenceContext.Provider value={value}>
      {children}
    </FeedbackPreferenceContext.Provider>
  );
};
