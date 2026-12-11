import {useEffect, useState, type FC, type ReactNode} from 'react';

import {
  readFeedbackShortcutEnabled,
  writeFeedbackShortcutEnabled,
  type FeedbackShortcutStorage,
} from './feedbackPreference.js';
import {FeedbackPreferenceContextProvider} from './FeedbackPreferenceContextProvider.js';
import {useAnalyticsLogger} from './useAnalyticsLogger.js';

// Web hosts that mount the provider without an injected storage keep the
// pre-#678 behavior: persist to localStorage. Platforms without a global
// localStorage (the native app) must inject their own storage — there the
// fallback is undefined and setEnabled only updates in-memory state.
const localStorageFallback: FeedbackShortcutStorage | undefined =
  typeof localStorage === 'undefined'
    ? undefined
    : {
        getItem: (key: string) => localStorage.getItem(key),
        setItem: (key: string, value: string) => {
          localStorage.setItem(key, value);
        },
        removeItem: (key: string) => {
          localStorage.removeItem(key);
        },
      };

type FeedbackPreferenceProviderProps = {
  /** Content that can consume the feedback preference via context. */
  children: ReactNode;
  /** Storage used to persist the preference; when omitted, localStorage is used where available. */
  storage?: FeedbackShortcutStorage;
  /** Initial enabled state; when provided, the stored value is not read. */
  initialEnabled?: boolean;
};

export const FeedbackPreferenceProvider: FC<
  FeedbackPreferenceProviderProps
> = ({children, storage, initialEnabled}) => {
  const logger = useAnalyticsLogger();
  const effectiveStorage = storage ?? localStorageFallback;
  const [enabled, setEnabledState] = useState(initialEnabled ?? false);

  useEffect(() => {
    if (initialEnabled !== undefined || !effectiveStorage) {
      return;
    }
    let cancelled = false;
    readFeedbackShortcutEnabled(effectiveStorage)
      .then(value => {
        if (!cancelled) {
          setEnabledState(value);
        }
      })
      .catch((error: unknown) => {
        logger.warn('failed to read the feedback shortcut preference', {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [initialEnabled, effectiveStorage, logger]);

  const setEnabled = (nextEnabled: boolean) => {
    if (effectiveStorage) {
      writeFeedbackShortcutEnabled(effectiveStorage, nextEnabled).catch(
        (error: unknown) => {
          logger.warn('failed to persist the feedback shortcut preference', {
            error: error instanceof Error ? error.message : String(error),
          });
        },
      );
    }
    setEnabledState(nextEnabled);
  };

  return (
    <FeedbackPreferenceContextProvider
      enabled={enabled}
      setEnabled={setEnabled}
    >
      {children}
    </FeedbackPreferenceContextProvider>
  );
};
