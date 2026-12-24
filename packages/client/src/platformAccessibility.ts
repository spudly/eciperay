/* eslint-disable max-lines -- single cohesive accessibility helper (prop translation for every platform in one definition); splitting it would scatter one helper across files (#902 T4) */
import type {
  AccessibilityRole,
  AccessibilityState,
  AccessibilityValue,
  Role,
} from 'react-native';
import {isWeb} from 'tamagui';

/**
 * PlatformAccessibilityProps (#1016, DS #1137): copied from the DS
 * widgets/accessibility module with the RecipeDetailPage views that consume it
 * — the DS widget layer is not a package export, so the helper copies into the
 * host with its consumers. Behavior preserved verbatim from the DS source.
 */
/**
 * React Native accessibility props a DS component accepts, plus the ARIA props
 * a caller may already have supplied for the same semantics (the ARIA form wins
 * on web).
 */
export type TranslatableAccessibilityProps = {
  'accessible'?: boolean | undefined;
  'accessibilityElementsHidden'?: boolean | undefined;
  'accessibilityHint'?: string | undefined;
  'accessibilityLabel'?: string | undefined;
  'accessibilityLabelledBy'?: string | string[] | undefined;
  'accessibilityLiveRegion'?: 'none' | 'polite' | 'assertive' | undefined;
  'accessibilityRole'?: AccessibilityRole | undefined;
  'accessibilityState'?: AccessibilityState | undefined;
  'accessibilityValue'?: AccessibilityValue | undefined;
  'role'?: Role | undefined;
  'aria-busy'?: boolean | undefined;
  'aria-checked'?: boolean | 'mixed' | undefined;
  'aria-disabled'?: boolean | undefined;
  'aria-expanded'?: boolean | undefined;
  'aria-hidden'?: boolean | undefined;
  'aria-label'?: string | undefined;
  'aria-labelledby'?: string | undefined;
  'aria-level'?: number | undefined;
  'aria-live'?: 'off' | 'polite' | 'assertive' | undefined;
  'aria-selected'?: boolean | undefined;
  'aria-valuemax'?: number | undefined;
  'aria-valuemin'?: number | undefined;
  'aria-valuenow'?: number | undefined;
  'aria-valuetext'?: string | undefined;
};

/**
 * The platform-correct prop set produced by `platformAccessibilityProps`.
 * Identical to the input shape except `role`: Tamagui's `role` prop is typed
 * `role?: Role` WITHOUT `| undefined`, and this repo compiles with
 * `exactOptionalPropertyTypes`, so a spreadable result must not declare `role?:
 * Role | undefined`. The helper only ever SETS the key when it has a value, so
 * the tighter declaration is honest.
 */
export type PlatformAccessibilityProps = Omit<
  TranslatableAccessibilityProps,
  'role'
> & {role?: Role};

/**
 * React Native roles whose ARIA equivalent differs. Every other RN role name
 * (`button`, `checkbox`, `radio`, `switch`, `tab`, …) is spelled the same in
 * ARIA and passes through unchanged.
 */
const webRoleByNativeRole: Record<string, Role> = {
  adjustable: 'slider',
  header: 'heading',
  image: 'img',
  imagebutton: 'button',
};

//
// Translate React Native accessibility props to the current platform's prop set
// (#235).
//
// Tamagui's web renderer does NOT do this mapping: it passes unknown props
// straight to the DOM, so a component that forwards `accessibilityLabel` /
// `accessibilityState` / `accessibilityRole` to a Tamagui element renders
// `accessibilitylabel="…"`, `accessibilitystate="[object Object]"`, and
// `accessibilityrole="…"` as raw HTML attributes on web — no `aria-label`, so

//
// the element has NO accessible name (a hidden BlankWord's button was an
// unnamed button to screen readers and to role+name queries). Native is
// unaffected: the RN props are the correct props there.
//
// On web this returns the ARIA equivalents and drops the RN-only props:
// `accessibilityLabel` → `aria-label`, `accessibilityLabelledBy` →
// `aria-labelledby`, `accessibilityRole` → `role`, each `accessibilityState`
// field → its `aria-*` counterpart (`disabled` → `aria-disabled`, `selected` →

//
// `aria-selected`, `checked` → `aria-checked`, `busy` → `aria-busy`, `expanded`
// → `aria-expanded`), `accessibilityValue` → `aria-valuemin` / `aria-valuemax`
// / `aria-valuenow` / `aria-valuetext`, `accessibilityLiveRegion` → `aria-live`
// (`"none"` → `"off"`), and `accessibilityElementsHidden` → `aria-hidden`.
// `accessibilityHint` and `accessible` have no ARIA equivalent expressible as a
// bare attribute (a hint would need a described-by target element), so they are
// dropped on web only. A caller-supplied ARIA prop or `role` always wins over
// the translated RN prop.

//
//
// On native the input is returned unchanged: the RN props are correct there,
// and caller ARIA props pass through exactly as they did before this helper
// existed (Tamagui's native renderer translates the ones it knows).
function setTranslated<K extends keyof PlatformAccessibilityProps>(
  translated: PlatformAccessibilityProps,
  key: K,
  value: PlatformAccessibilityProps[K] | undefined,
): void {
  if (value !== undefined) {
    translated[key] = value;
  }
}

function webLabelProps(
  input: TranslatableAccessibilityProps,
): PlatformAccessibilityProps {
  const translated: PlatformAccessibilityProps = {};
  const labelledBy = Array.isArray(input.accessibilityLabelledBy)
    ? input.accessibilityLabelledBy.join(' ')
    : input.accessibilityLabelledBy;
  setTranslated(
    translated,
    'aria-label',
    input['aria-label'] ?? input.accessibilityLabel,
  );
  setTranslated(
    translated,
    'aria-labelledby',
    input['aria-labelledby'] ?? labelledBy,
  );
  return translated;
}

function webRoleProps(
  input: TranslatableAccessibilityProps,
): PlatformAccessibilityProps {
  const translated: PlatformAccessibilityProps = {};
  // RN roles with no entry above are spelled the same in ARIA; the
  // cast covers the handful of platform-only RN roles (e.g.
  // "viewgroup"), which pass through as a best effort.
  const resolvedRole =
    input.role ??
    (input.accessibilityRole
      ? (webRoleByNativeRole[input.accessibilityRole] ??
        (input.accessibilityRole as Role))
      : undefined);
  setTranslated(translated, 'role', resolvedRole);
  return translated;
}

function webStateProps(
  input: TranslatableAccessibilityProps,
): PlatformAccessibilityProps {
  const translated: PlatformAccessibilityProps = {};
  const state = input.accessibilityState;
  setTranslated(
    translated,
    'aria-disabled',
    input['aria-disabled'] ?? state?.disabled,
  );
  setTranslated(
    translated,
    'aria-selected',
    input['aria-selected'] ?? state?.selected,
  );
  setTranslated(
    translated,
    'aria-checked',
    input['aria-checked'] ?? state?.checked,
  );
  setTranslated(translated, 'aria-busy', input['aria-busy'] ?? state?.busy);
  setTranslated(
    translated,
    'aria-expanded',
    input['aria-expanded'] ?? state?.expanded,
  );
  return translated;
}

function webMiscProps(
  input: TranslatableAccessibilityProps,
): PlatformAccessibilityProps {
  const translated: PlatformAccessibilityProps = {};
  setTranslated(translated, 'aria-level', input['aria-level']);
  const live =
    input['aria-live'] ??
    (input.accessibilityLiveRegion === 'none'
      ? 'off'
      : input.accessibilityLiveRegion);
  setTranslated(translated, 'aria-live', live);
  setTranslated(
    translated,
    'aria-hidden',
    input['aria-hidden'] ?? input.accessibilityElementsHidden,
  );
  return translated;
}

function webValueProps(
  input: TranslatableAccessibilityProps,
): PlatformAccessibilityProps {
  const translated: PlatformAccessibilityProps = {};
  const value = input.accessibilityValue;
  setTranslated(
    translated,
    'aria-valuemin',
    input['aria-valuemin'] ?? value?.min,
  );
  setTranslated(
    translated,
    'aria-valuemax',
    input['aria-valuemax'] ?? value?.max,
  );
  setTranslated(
    translated,
    'aria-valuenow',
    input['aria-valuenow'] ?? value?.now,
  );
  setTranslated(
    translated,
    'aria-valuetext',
    input['aria-valuetext'] ?? value?.text,
  );
  return translated;
}

export function platformAccessibilityProps(
  input: TranslatableAccessibilityProps,
): PlatformAccessibilityProps {
  if (!isWeb) {
    // Pass the defined props through untouched (filtering undefined
    // values only so the result satisfies the tighter `role` typing
    // above under exactOptionalPropertyTypes). `aria-level` is the
    // one exception: it is ARIA-only (React Native has no heading
    // level prop — the `header` role alone carries heading semantics
    // there), so it is dropped rather than forwarded to a native view.
    return Object.fromEntries(
      Object.entries(input).filter(
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- entries() widens the optional props to a value type that claims they are always defined; at runtime they are absent or undefined, so the filter is load-bearing
        ([key, value]) => value !== undefined && key !== 'aria-level',
      ),
    );
  }
  return {
    ...webLabelProps(input),
    ...webRoleProps(input),
    ...webStateProps(input),
    ...webMiscProps(input),
    ...webValueProps(input),
  };
}
