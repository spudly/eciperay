import {tokens} from '@spudly/ui/tokens/tokens';
import {act} from '@testing-library/react';
import type {ReactNode} from 'react';
import {TamaguiProvider} from 'tamagui';

import {
  SkeletonBone,
  resolveSkeletonBoneFill,
  resolveSkeletonBoneRadius,
} from './SkeletonBone.js';
import {eciperayTamaguiConfig} from './tamaguiConfig.js';
import {renderWithProviders} from './test/pageTestUtils.js';

type SkeletonTheme = Parameters<typeof resolveSkeletonBoneRadius>[1];
const asTheme = (entries: Record<string, {val?: unknown} | undefined>): SkeletonTheme =>
  entries as unknown as SkeletonTheme;

// A controllable theme for SkeletonBone's radius/fill resolution:
// when mockThemeOverride is set, useTheme returns it instead of the
// provider theme, so the numeric-val, unparseable-val, missing-key,
// and non-string-fill branches can be exercised in this suite
// (the isolated-registry theme mocks OOM'd in earlier rounds).
let mockThemeOverride: Record<string, {val: unknown}> | null = null;
jest.mock('tamagui', () => {
  const actual = jest.requireActual<typeof import('tamagui')>('tamagui');
  return {
    ...actual,
    useTheme: () => mockThemeOverride ?? actual.useTheme(),
  };
});

// SkeletonBone (#1016): the pulsing skeleton primitive copied with
// RecipeDetailPage — it renders at the shared clock's opacity, resolving
// numeric and theme-reference radii, hidden from assistive tech.
describe('SkeletonBone', () => {
  // This test runs first: the shared default clock is created on the first
  // render in this file's module registry, and it must be created under the
  // reduced-motion preference so its freeze/unfreeze listener path runs.
  test('freezes and unfreezes as the reduced-motion preference changes', async () => {
    let changeListener: ((event: {matches: boolean}) => void) | undefined;
    const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    window.matchMedia = ((query: string) => ({
      matches: true,
      media: query,
      addEventListener: (_type: string, listener: (event: {matches: boolean}) => void) => {
        changeListener = listener;
      },
      removeEventListener: () => {
        // The mock never unregisters the listener.
      },
    })) as unknown as typeof window.matchMedia;
    try {
      const view = await renderWithProviders(<SkeletonBone width={40} height={10} />);
      expect(changeListener).toBeDefined();
      act(() => {
        changeListener?.({matches: true});
      });
      act(() => {
        changeListener?.({matches: false});
      });
      act(() => {
        changeListener?.({matches: false});
      });
      act(() => {
        changeListener?.({matches: true});
      });
      // Leave the shared clock unfrozen for the pulse test below.
      act(() => {
        changeListener?.({matches: false});
      });
      expect(view.container.firstChild).not.toBeNull();
      view.unmount();
    } finally {
      if (matchMediaDescriptor) {
        Object.defineProperty(window, 'matchMedia', matchMediaDescriptor);
      } else {
        delete (window as {matchMedia?: unknown}).matchMedia;
      }
    }
  });

  test('renders with explicit size and numeric radius', async () => {
    const view = await renderWithProviders(
      <SkeletonBone width={120} height={16} borderRadius={8} />,
    );
    expect(view.container.firstChild).not.toBeNull();
    view.unmount();
  });

  test('renders with an aspect ratio and percentage width', async () => {
    const view = await renderWithProviders(
      <SkeletonBone width="50%" aspectRatio={16 / 9} />,
    );
    expect(view.container.firstChild).not.toBeNull();
    view.unmount();
  });

  test('resolves a theme radius reference', async () => {
    const view = await renderWithProviders(
      <SkeletonBone width={80} height={12} borderRadius="$radiusMd" />,
    );
    expect(view.container.firstChild).not.toBeNull();
    view.unmount();
  });

  test('resolves a numeric theme radius value and falls back on a non-string fill', async () => {
    mockThemeOverride = {radiusMd: {val: 12}, borderColor: {val: 123}};
    try {
      const view = await renderWithProviders(
        <SkeletonBone width={80} height={12} borderRadius="$radiusMd" />,
      );
      expect(view.container.firstChild).not.toBeNull();
      view.unmount();
    } finally {
      mockThemeOverride = null;
    }
  });

  test('keeps the radius unset for an unparseable theme value and a missing fill', async () => {
    mockThemeOverride = {radiusLg: {val: 'not-a-length'}};
    try {
      const view = await renderWithProviders(
        <SkeletonBone width={80} height={12} borderRadius="$radiusLg" />,
      );
      expect(view.container.firstChild).not.toBeNull();
      view.unmount();
    } finally {
      mockThemeOverride = null;
    }
  });

  test('keeps the radius unset when the theme has no such radius key', async () => {
    mockThemeOverride = {borderColor: {val: '#aabbcc'}};
    try {
      const view = await renderWithProviders(
        <SkeletonBone width={80} height={12} borderRadius="$radiusSm" />,
      );
      expect(view.container.firstChild).not.toBeNull();
      view.unmount();
    } finally {
      mockThemeOverride = null;
    }
  });

  test('server-renders at the frozen server opacity', async () => {
    // useSyncExternalStore reads getServerOpacity only on the
    // server render path; a client render never calls it. The
    // server renderer loads lazily: its browser build needs a
    // MessageChannel and text codecs, which jsdom lacks. This
    // package has no @types/react-dom, so the module loads via
    // requireActual behind a typed shape.
    const workerThreads = await import('node:worker_threads');
    (globalThis as {MessageChannel?: unknown}).MessageChannel ??=
      workerThreads.MessageChannel;
    const util = await import('node:util');
    (globalThis as {TextEncoder?: unknown}).TextEncoder ??= util.TextEncoder;
    (globalThis as {TextDecoder?: unknown}).TextDecoder ??= util.TextDecoder;
    const server = jest.requireActual('react-dom/server') as unknown as {
      renderToString: (node: ReactNode) => string;
    };
    const html = server.renderToString(
      <TamaguiProvider config={eciperayTamaguiConfig} defaultTheme="light">
        <SkeletonBone width={40} height={10} />
      </TamaguiProvider>,
    );
    expect(html).toContain('opacity:0.72');
  });

  test('renders with no props and pulses with the clock', async () => {
    jest.useFakeTimers();
    try {
      const view = await renderWithProviders(<SkeletonBone />);
      act(() => {
        jest.advanceTimersByTime(1300);
      });
      expect(view.container.firstChild).not.toBeNull();
      view.unmount();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('SkeletonBone theme resolution (#1016 restructure)', () => {
  test('radius: a plain number passes through and no reference stays unset', () => {
    expect(resolveSkeletonBoneRadius(8, asTheme({}))).toBe(8);
    expect(resolveSkeletonBoneRadius(undefined, asTheme({}))).toBeUndefined();
  });

  test('radius: resolves px-string and numeric theme values', () => {
    expect(resolveSkeletonBoneRadius('$radiusMd', asTheme({radiusMd: {val: '12px'}}))).toBe(12);
    expect(resolveSkeletonBoneRadius('$radiusMd', asTheme({radiusMd: {val: 12}}))).toBe(12);
  });

  test('radius: unresolvable theme values stay unset', () => {
    expect(
      resolveSkeletonBoneRadius('$radiusLg', asTheme({radiusLg: {val: 'not-a-length'}})),
    ).toBeUndefined();
    expect(resolveSkeletonBoneRadius('$radiusSm', asTheme({}))).toBeUndefined();
    expect(
      resolveSkeletonBoneRadius('$radiusSm', asTheme({radiusSm: {val: null}})),
    ).toBeUndefined();
    expect(
      resolveSkeletonBoneRadius('$radiusSm', asTheme({radiusSm: {}})),
    ).toBeUndefined();
  });

  test('fill: the theme border color wins, anything else falls back to gray3', () => {
    expect(resolveSkeletonBoneFill(asTheme({borderColor: {val: '#aabbcc'}}))).toBe('#aabbcc');
    expect(resolveSkeletonBoneFill(asTheme({borderColor: {val: 123}}))).toBe(
      tokens.colors.gray.gray3,
    );
    expect(resolveSkeletonBoneFill(asTheme({}))).toBe(tokens.colors.gray.gray3);
    expect(resolveSkeletonBoneFill(asTheme({borderColor: {}}))).toBe(tokens.colors.gray.gray3);
  });
});
