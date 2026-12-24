/* eslint-disable max-lines -- single cohesive skeleton component (clock store, props, and bone render in one definition); splitting it would scatter one component across files (#902 T4) */
/**
 * SkeletonBone (#1016, DS #1137): copied into the host with RecipeDetailPage —
 * the bone is an internal DS skeleton primitive, not exported from
 * @spudly/ui's widgets barrel in 20.0.0. The shared pulse clock machinery
 * copies with it, behavior preserved verbatim from the DS SkeletonClock source.
 */
import {createContext, useContext, useSyncExternalStore, type FC} from 'react';
import {View, styled, useTheme, isWeb} from 'tamagui';
import {tokens} from '@spudly/ui/tokens';

import {platformAccessibilityProps} from './platformAccessibility.js';

/**
 * The shared pulse behind every skeleton primitive (#278).
 *
 * One clock, one phase: the phase is derived from the absolute
 * wall-clock time (modulo the cycle), so every bone on a screen —
 * inside a SkeletonClock provider or not, mounted together or
 * staggered — computes the SAME opacity at the same moment.
 * Synchronization is by construction, not by coordination.
 */

/*
 *
 * Why a phase store and not React Native's Animated value: the
 * package root may not value-import react-native (the root entry
 * is loaded in plain Node by the test suite, where react-native
 * does not parse — the BoundedList rule), and the Tamagui config
 * registers no native animation driver. A tiny external store
 * driven by requestAnimationFrame gives the identical contract —
 */

/*
 * one looping value every primitive reads — with no new
 * dependency and no platform imports. Subscribers are the bone
 * leaves, so the per-frame updates re-render bones only.
 *
 * Reduced motion: on web the clock freezes when the OS asks for
 * reduced motion (prefers-reduced-motion), and a provider can
 * freeze explicitly (deterministic captures: Chromatic / Android
 */

/*
 * VR pass `frozen`). Native reduced-motion cannot be read without
 * the react-native import the root forbids, so native hosts that
 * need the freeze pass `frozen` — the default native experience
 * pulses, matching the platform's other indeterminate loaders.
 */

const CYCLE_MS = 1200;
const OPACITY_MIN = 0.45;
const OPACITY_MAX = 1;
const FROZEN_OPACITY = 0.72;

/** The eased pulse opacity for an absolute timestamp. */
function pulseOpacity(now: number): number {
  const t = (now % CYCLE_MS) / CYCLE_MS;
  const triangle = t < 0.5 ? t * 2 : (1 - t) * 2;
  // Smoothstep easing on the way up and down (ease-in-out).
  const eased = triangle * triangle * (3 - 2 * triangle);
  return OPACITY_MIN + (OPACITY_MAX - OPACITY_MIN) * eased;
}

type SkeletonClockStore = {
  subscribe: (listener: () => void) => () => void;
  getOpacity: () => number;
  getServerOpacity: () => number;
  setFrozen: (frozen: boolean) => void;
};

type SkeletonClockState = {
  listeners: Set<() => void>;
  frozen: boolean;
  frame: number | null;
  lastOpacity: number;
};

function notifyClockListeners(state: SkeletonClockState): void {
  for (const listener of state.listeners) listener();
}

function stopClockLoop(state: SkeletonClockState): void {
  if (state.frame !== null) {
    cancelAnimationFrame(state.frame);
    state.frame = null;
  }
}

function tickClock(state: SkeletonClockState): void {
  state.frame = null;
  const next = pulseOpacity(Date.now());
  if (Math.abs(next - state.lastOpacity) > 0.002) {
    state.lastOpacity = next;
    notifyClockListeners(state);
  }
  if (state.listeners.size > 0 && !state.frozen) {
    state.frame = requestAnimationFrame(() => {
      tickClock(state);
    });
  }
}

function startClockLoop(state: SkeletonClockState): void {
  if (state.frame === null && !state.frozen && state.listeners.size > 0) {
    state.frame = requestAnimationFrame(() => {
      tickClock(state);
    });
  }
}

function setClockFrozen(state: SkeletonClockState, next: boolean): void {
  if (state.frozen === next) return;
  state.frozen = next;
  if (state.frozen) {
    stopClockLoop(state);
  } else {
    state.lastOpacity = pulseOpacity(Date.now());
    startClockLoop(state);
  }
  notifyClockListeners(state);
}

function createSkeletonClockStore(initiallyFrozen: boolean): SkeletonClockStore {
  const state: SkeletonClockState = {
    listeners: new Set<() => void>(),
    frozen: initiallyFrozen,
    frame: null,
    lastOpacity: initiallyFrozen ? FROZEN_OPACITY : pulseOpacity(Date.now()),
  };
  return {
    subscribe: (listener) => {
      state.listeners.add(listener);
      startClockLoop(state);
      return () => {
        state.listeners.delete(listener);
        if (state.listeners.size === 0) stopClockLoop(state);
      };
    },
    getOpacity: () => (state.frozen ? FROZEN_OPACITY : state.lastOpacity),
    getServerOpacity: () => FROZEN_OPACITY,
    setFrozen: (next) => {
      setClockFrozen(state, next);
    },
  };
}

const SkeletonClockContext = createContext<SkeletonClockStore | null>(null);

function webPrefersReducedMotion(): boolean {
  if (!isWeb || typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

let defaultStore: SkeletonClockStore | null = null;
const defaultCaptureFrozen = false;
let defaultReducedMotion = false;

function applyDefaultFrozen(): void {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- defaultStore is assigned by getDefaultStore after module init; TS narrows the module let to its null initializer here, but at runtime it may hold the live store
  defaultStore?.setFrozen(defaultCaptureFrozen || defaultReducedMotion);
}

function getDefaultStore(): SkeletonClockStore {
  if (defaultStore === null) {
    defaultReducedMotion = webPrefersReducedMotion();
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- defaultCaptureFrozen is a const false today, but it is the capture-freeze override seam: the || keeps the reduced-motion flag wired if the override is ever flipped
    const store = createSkeletonClockStore(defaultCaptureFrozen || defaultReducedMotion);
    defaultStore = store;
    // The provider path live-tracks the web reduced-motion
    // preference; the shared default store must too, or
    // provider-less bones would keep pulsing after the user
    // enables reduced motion mid-session. The preference and the
    // capture override are separate flags: clearing one must
    // never clear the other (CodeRabbit on PR #662).
    if (isWeb && typeof window !== "undefined" && typeof window.matchMedia === "function") {
      window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (event) => {
        defaultReducedMotion = event.matches;
        applyDefaultFrozen();
      });
    }
  }
  return defaultStore;
}




/**
 * The current pulse opacity from the enclosing clock (or the
 * shared default clock). Internal: the primitives consume it; it
 * is not part of the package's public surface.
 */
function useSkeletonOpacity(): number {
  const store = useContext(SkeletonClockContext) ?? getDefaultStore();
  return useSyncExternalStore(store.subscribe, store.getOpacity, store.getServerOpacity);
}

const BoneBase = styled(View, {
  name: "SkeletonBone",
});

/** The per-theme radius steps a bone may reference (#1044). */
type RadiusThemeReference =
  | "$radiusSm"
  | "$radiusMd"
  | "$radiusLg"
  | "$radiusXl"
  | "$radiusImage"
  | "$radiusImageSm";
type RadiusThemeKey = RadiusThemeReference extends `$${infer K}` ? K : never;

export type SkeletonBoneProps = {
  /** Bone width in pixels, or a percentage string of its container. */
  width?: number | `${number}%`;
  /** Bone height in pixels; omit it when `aspectRatio` sizes the bone instead. */
  height?: number;
  /** Aspect ratio (width / height) the bone holds instead of a
   * fixed height — for bones standing in for aspect-shaped media
   * (Thumbnail's hero frame, #721). */
  aspectRatio?: number;
  /**
   * A corner radius: a plain number, or a `$radius*` theme
   * reference (#1044) for a step that varies per brand theme —
   * the bone renders through a plain style object, which cannot
   * resolve Tamagui references, so the widget resolves the
   * reference against the active theme itself (the fill pattern
   * below).
   */
  borderRadius?: number | RadiusThemeReference;
};

/**
 * One pulsing bone: theme border-role fill at the shared clock's
 * opacity, hidden from assistive tech (a skeleton announces
 * nothing — the region it stands in for carries the busy state).
 * Internal building block for the skeleton primitives; not
 * exported from the package barrel.
 */
type SkeletonTheme = ReturnType<typeof useTheme>;

/**
 * Resolve a bone's corner radius against the active theme
 * (#1016 coverage restructure, Stephen 2026-12-24): a plain
 * number passes through unchanged; a `$radius*` reference
 * resolves to the theme's step value — theme radius values are
 * px strings ("12px"), and a numeric val is accepted too, in
 * case the registration ever changes; anything unresolvable
 * (missing key, unparseable or non-numeric val, no reference)
 * leaves the radius unset. A pure function of its inputs so the
 * suite can cover every branch directly, without rendering
 * through a theme mock.
 */
export function resolveSkeletonBoneRadius(
  borderRadius: SkeletonBoneProps['borderRadius'],
  theme: SkeletonTheme,
): number | undefined {
  if (typeof borderRadius === 'number') {
    return borderRadius;
  }
  if (typeof borderRadius !== 'string') {
    return undefined;
  }
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- Tamagui theme values are possibly undefined under the standalone strict tsc check (TagsPage compat tests); the chain is load-bearing there.
  const themeValue = theme[borderRadius.slice(1) as RadiusThemeKey]?.val;
  const parsed = typeof themeValue === 'string' ? Number.parseFloat(themeValue) : themeValue;
  return typeof parsed === 'number' && !Number.isNaN(parsed) ? parsed : undefined;
}

/**
 * The bone's fill: the active theme's border role, read from
 * the theme (the tag-color / button-glyph pattern) so the bone
 * is the same color on web and native renderers alike. The
 * fallback is the base theme's border value (gray3).
 */
export function resolveSkeletonBoneFill(theme: SkeletonTheme): string {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- Tamagui theme values are possibly undefined under the standalone strict tsc check (TagsPage compat tests); the chain is load-bearing there.
  return typeof theme.borderColor?.val === 'string' ? theme.borderColor.val : tokens.colors.gray.gray3;
}

export const SkeletonBone: FC<SkeletonBoneProps> = ({ width, height, aspectRatio, borderRadius }) => {
  const opacity = useSkeletonOpacity();
  const theme = useTheme();
  const radiusValue = resolveSkeletonBoneRadius(borderRadius, theme);
  const fill = resolveSkeletonBoneFill(theme);
  return (
    <BoneBase
      style={{ width, height, aspectRatio, borderRadius: radiusValue, opacity, backgroundColor: fill }}
      {...platformAccessibilityProps({ accessibilityElementsHidden: true })}
    />
  );
};
