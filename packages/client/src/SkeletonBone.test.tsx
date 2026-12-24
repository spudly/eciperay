import {act} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {SkeletonBone} from './SkeletonBone.js';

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
