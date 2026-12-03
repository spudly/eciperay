import {screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {vi} from 'vitest';

import {renderWithProviders} from '../test/testUtils.js';

import {
  AiSessionHost,
  type AiSessionFlowApi,
  type AiSessionState,
} from './AiSessionHost.js';

/**
 * Direct-host tests for the AiSessionHost gaps the page-level suites
 * (GenerateAiPage / TweakAiPage) cannot reach: storage failures on the
 * restore read, non-Error restore rejections, and the shared-start
 * adoption outcomes (rejected / superseded) that need several host
 * instances sharing one storage key (#798 tranche A).
 */

const config = {
  title: 'Generate with AI',
  intro: 'Describe the dish you have in mind',
  promptPlaceholder: 'Describe the dish',
  startLabel: 'Start planning',
  startPendingLabel: 'Planning…',
  previewTitle: 'Preview',
  finalizeLabel: 'Save recipe',
  finalizePendingLabel: 'Saving…',
  phaseLabel: (phase: AiSessionState['phase']) => `Phase: ${phase}`,
};

const makeSession = (
  overrides: Partial<AiSessionState> = {},
): AiSessionState => ({
  id: 'session-1',
  phase: 'planning',
  messages: [{role: 'assistant', content: 'Plan for cookies'}],
  proposedRecipe: null,
  ...overrides,
});

const makeApi = (): AiSessionFlowApi => ({
  start: vi.fn().mockResolvedValue({session: makeSession()}),
  get: vi.fn().mockResolvedValue({session: makeSession()}),
  sendMessage: vi.fn().mockResolvedValue({session: makeSession()}),
  approvePlan: vi.fn().mockResolvedValue({session: makeSession()}),
  finalize: vi.fn().mockResolvedValue({}),
  cancel: vi.fn().mockResolvedValue({}),
});

const renderHost = (
  api: AiSessionFlowApi,
  storageKey: string,
  testId?: string,
) =>
  renderWithProviders(
    <div data-testid={testId ?? 'host'}>
      <AiSessionHost
        config={config}
        api={api}
        storageKey={storageKey}
        onEmptyCancel={() => {}}
        onFinalizeSuccess={() => {}}
        onCancelSuccess={() => {}}
      />
    </div>,
  );

describe('AiSessionHost (#798 tranche A)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('renders the fresh form when reading the stored session id throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage unavailable');
    });
    const api = makeApi();
    await renderHost(api, 'test-key-throwing-storage');
    // The storage failure is swallowed into "no stored session": the
    // fresh start form renders and no restore is attempted.
    expect(
      screen.getByRole('button', {name: 'Start planning'}),
    ).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  test('keeps the stored id when the restore fails with a non-Error rejection', async () => {
    localStorage.setItem('test-key-non-error', 'session-9');
    const api = makeApi();
    vi.mocked(api.get).mockRejectedValue('gateway timeout');
    await renderHost(api, 'test-key-non-error');
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('session-9');
    });
    // A non-Error failure has no message to match against the
    // definitive not-found texts, so the id is kept for a later visit.
    // The busy state lifts once the restore settles: with a prompt
    // typed, the start button becomes enabled again.
    const user = userEvent.setup();
    await user.type(
      screen.getByPlaceholderText('Describe the dish'),
      'cookies',
    );
    await waitFor(() => {
      expect(
        screen.getByRole('button', {name: 'Start planning'}),
      ).toBeEnabled();
    });
    expect(localStorage.getItem('test-key-non-error')).toBe('session-9');
  });

  test('an adopting host returns to the fresh form when the shared start fails', async () => {
    let rejectStart!: (error: Error) => void;
    const api = makeApi();
    vi.mocked(api.start).mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectStart = reject;
        }),
    );
    const user = userEvent.setup();
    const first = await renderHost(api, 'test-key-adopt-fail', 'first');
    const firstScope = within(screen.getByTestId('first'));
    await user.type(
      firstScope.getByPlaceholderText('Describe the dish'),
      'cookies',
    );
    await user.click(
      firstScope.getByRole('button', {name: 'Start planning'}),
    );
    await waitFor(() => {
      expect(api.start).toHaveBeenCalledTimes(1);
    });
    first.unmount();

    // The remounted host adopts the in-flight start: it shows the
    // pending state while the start is unresolved.
    const second = await renderHost(api, 'test-key-adopt-fail', 'second');
    const secondScope = within(screen.getByTestId('second'));
    expect(
      secondScope.getByRole('button', {name: 'Planning…'}),
    ).toBeDisabled();

    // When the shared start fails, the adopting host surfaces nothing
    // (the originating host owns the error) and returns to the fresh
    // form instead of staying busy forever.
    rejectStart(new Error('start exploded'));
    await waitFor(() => {
      expect(
        secondScope.getByRole('button', {name: 'Start planning'}),
      ).toBeInTheDocument();
    });
    expect(api.get).not.toHaveBeenCalled();
    second.unmount();
  });

  test('an adopting host ignores a shared start superseded by a newer start', async () => {
    let resolveFirstStart!: (value: {session: AiSessionState}) => void;
    const api = makeApi();
    vi.mocked(api.start)
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            resolveFirstStart = resolve;
          }),
      )
      .mockResolvedValue({session: makeSession({id: 'session-2'})});
    const user = userEvent.setup();

    // A bystander host mounted before any start exists: it never
    // adopts (its adopt check already ran), so it can begin the newer
    // start that supersedes the first one.
    await renderHost(api, 'test-key-supersede', 'bystander');
    const first = await renderHost(api, 'test-key-supersede', 'first');
    const firstScope = within(screen.getByTestId('first'));
    await user.type(
      firstScope.getByPlaceholderText('Describe the dish'),
      'cookies',
    );
    await user.click(
      firstScope.getByRole('button', {name: 'Start planning'}),
    );
    await waitFor(() => {
      expect(api.start).toHaveBeenCalledTimes(1);
    });
    first.unmount();

    // This host adopts the first (still in-flight) start.
    await renderHost(api, 'test-key-supersede', 'adopter');
    const adopterScope = within(screen.getByTestId('adopter'));
    expect(
      adopterScope.getByRole('button', {name: 'Planning…'}),
    ).toBeDisabled();

    // The bystander begins a newer start for the same flow, which
    // supersedes the adopted one.
    const bystanderScope = within(screen.getByTestId('bystander'));
    await user.type(
      bystanderScope.getByPlaceholderText('Describe the dish'),
      'brownies',
    );
    await user.click(
      bystanderScope.getByRole('button', {name: 'Start planning'}),
    );
    await waitFor(() => {
      expect(api.start).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(localStorage.getItem('test-key-supersede')).toBe('session-2');
    });

    // The superseded start now resolves late: the adopting host must
    // not store its id, restore it, or surface it.
    resolveFirstStart({session: makeSession({id: 'session-1'})});
    await waitFor(() => {
      expect(
        adopterScope.getByRole('button', {name: 'Start planning'}),
      ).toBeInTheDocument();
    });
    expect(api.get).not.toHaveBeenCalledWith('session-1');
    expect(localStorage.getItem('test-key-supersede')).toBe('session-2');
  });
});
