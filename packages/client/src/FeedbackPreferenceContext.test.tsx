import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {FC} from 'react';

import {
  FeedbackPreferenceProvider,
  useFeedbackShortcutEnabled,
} from './FeedbackPreferenceContext.js';
import {FEEDBACK_SHORTCUT_STORAGE_KEY} from './feedbackPreference.js';

const ENABLE_LABEL = 'Enable';
const DISABLE_LABEL = 'Disable';

type ProbeProps = Record<string, never>;

const Probe: FC<ProbeProps> = () => {
  const {enabled, setEnabled} = useFeedbackShortcutEnabled();
  return (
    <>
      <span>{enabled ? 'on' : 'off'}</span>
      <button
        type="button"
        onClick={() => { setEnabled(true); }}
      >
        {ENABLE_LABEL}
      </button>
      <button
        type="button"
        onClick={() => { setEnabled(false); }}
      >
        {DISABLE_LABEL}
      </button>
    </>
  );
};

describe('FeedbackPreferenceContext', () => {
  test('provides feedback shortcut preference state', () => {
    render(
      <FeedbackPreferenceProvider initialEnabled={false}>
        <Probe />
      </FeedbackPreferenceProvider>,
    );

    expect(screen.getByText('off')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name: 'Enable'}));
    expect(screen.getByText('on')).toBeTruthy();
  });

  test('reads the stored value from localStorage when neither storage nor initialEnabled is injected', async () => {
    localStorage.setItem(FEEDBACK_SHORTCUT_STORAGE_KEY, 'true');
    render(
      <FeedbackPreferenceProvider>
        <Probe />
      </FeedbackPreferenceProvider>,
    );

    // Starts at the default (off) and flips once the stored value loads.
    expect(screen.getByText('off')).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText('on')).toBeTruthy();
    });
    localStorage.removeItem(FEEDBACK_SHORTCUT_STORAGE_KEY);
  });

  test('persists through the localStorage fallback: setItem on enable, removeItem on disable', async () => {
    localStorage.removeItem(FEEDBACK_SHORTCUT_STORAGE_KEY);
    render(
      <FeedbackPreferenceProvider>
        <Probe />
      </FeedbackPreferenceProvider>,
    );
    await waitFor(() => {
      expect(screen.getByText('off')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', {name: 'Enable'}));
    expect(screen.getByText('on')).toBeTruthy();
    expect(localStorage.getItem(FEEDBACK_SHORTCUT_STORAGE_KEY)).toBe('true');

    fireEvent.click(screen.getByRole('button', {name: 'Disable'}));
    expect(screen.getByText('off')).toBeTruthy();
    expect(localStorage.getItem(FEEDBACK_SHORTCUT_STORAGE_KEY)).toBeNull();
  });

  test('does not apply a stored value that resolves after unmount (effect cleanup)', async () => {
    localStorage.setItem(FEEDBACK_SHORTCUT_STORAGE_KEY, 'true');
    const {unmount} = render(
      <FeedbackPreferenceProvider>
        <Probe />
      </FeedbackPreferenceProvider>,
    );
    // Unmount synchronously, before the async read resolves: the
    // cleanup flips `cancelled`, so the late value is dropped and no
    // state update lands on the unmounted provider.
    unmount();
    await Promise.resolve();
    await Promise.resolve();
    expect(screen.queryByText('on')).toBeNull();
    localStorage.removeItem(FEEDBACK_SHORTCUT_STORAGE_KEY);
  });

  test('works in-memory only when the platform has no global localStorage (native fallback)', async () => {
    // The fallback is computed at module load, so reload the module in
    // an isolated registry with the localStorage global removed, and
    // render with that copy's React/react-dom (RTL cannot be imported
    // inside a test — it registers hooks).
    const descriptor = Object.getOwnPropertyDescriptor(
      window,
      'localStorage',
    );
    await jest.isolateModulesAsync(async () => {
      delete (globalThis as {localStorage?: unknown}).localStorage;
      try {
        (
          globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}
        ).IS_REACT_ACT_ENVIRONMENT = true;
        const React = await import('react');
        const {createRoot} = await import('react-dom/client');
        const fresh = await import('./FeedbackPreferenceContext.js');
        /* eslint-disable no-create-element/no-create-element -- elements must be built with the freshly imported React copy; JSX here would compile against the outer module's React and mix the two copies */
        const FreshProbe = () => {
          const {enabled, setEnabled} = fresh.useFeedbackShortcutEnabled();
          return React.createElement(
            React.Fragment,
            null,
            React.createElement('span', null, enabled ? 'on' : 'off'),
            React.createElement(
              'button',
              {
                type: 'button',
                onClick: () => {
                  setEnabled(true);
                },
              },
              'Enable',
            ),
          );
        };
        const container = document.createElement('div');
        document.body.appendChild(container);
        const root = createRoot(container);
        await React.act(async () => {
          root.render(
            React.createElement(
              fresh.FeedbackPreferenceProvider,
              null,
              React.createElement(FreshProbe),
            ),
          );
          await Promise.resolve();
        });
        /* eslint-enable no-create-element/no-create-element -- end of the fresh-React-copy section above */
        // No storage to read: the provider stays at the default, and
        // toggling updates only the in-memory state.
        expect(container.textContent).toContain('off');
        const button = container.querySelector('button');
        await React.act(async () => {
          button?.click();
          await Promise.resolve();
        });
        expect(container.textContent).toContain('on');
        await React.act(async () => {
          root.unmount();
          await Promise.resolve();
        });
        container.remove();
      } finally {
        if (descriptor) {
          Object.defineProperty(window, 'localStorage', descriptor);
        }
      }
    });
  });

  test.each([
    ['an Error', new Error('read failed')],
    ['a non-Error', 'read exploded'],
  ])(
    'logs a storage read failure (%s) and stays at the default',
    async (_label, failure) => {
      const storage = {
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case value is deliberately an Error or a non-Error to pin both logger branches
        getItem: () => Promise.reject(failure),
        setItem: () => Promise.resolve(),
        removeItem: () => Promise.resolve(),
      };
      render(
        <FeedbackPreferenceProvider storage={storage}>
          <Probe />
        </FeedbackPreferenceProvider>,
      );
      await waitFor(() => {
        expect(screen.getByText('off')).toBeTruthy();
      });
      // Let the rejected read settle through the logging catch.
      await Promise.resolve();
      await Promise.resolve();
      expect(screen.getByText('off')).toBeTruthy();
    },
  );

  test.each([
    ['an Error', new Error('write failed')],
    ['a non-Error', 'write exploded'],
  ])(
    'logs a storage write failure (%s) and still updates in memory',
    async (_label, failure) => {
      const storage = {
        getItem: () => Promise.resolve(null),
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case value is deliberately an Error or a non-Error to pin both logger branches
        setItem: () => Promise.reject(failure),
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case value is deliberately an Error or a non-Error to pin both logger branches
        removeItem: () => Promise.reject(failure),
      };
      render(
        <FeedbackPreferenceProvider storage={storage}>
          <Probe />
        </FeedbackPreferenceProvider>,
      );
      await waitFor(() => {
        expect(screen.getByText('off')).toBeTruthy();
      });
      fireEvent.click(screen.getByRole('button', {name: 'Enable'}));
      expect(screen.getByText('on')).toBeTruthy();
      await Promise.resolve();
      await Promise.resolve();
    },
  );

  test('throws when used outside the provider', () => {
    expect(() => render(<Probe />)).toThrow(
      'useFeedbackShortcutEnabled must be used within FeedbackPreferenceProvider',
    );
  });
});
