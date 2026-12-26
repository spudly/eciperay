import type {FC} from 'react';
import {Center} from '@spudly/ui/widgets/layout/Center';
import {Circle, Svg} from 'react-native-svg';
import {isWeb} from 'tamagui';

export type DragHandleViewProps = {
  /**
   * The grip's accessible name. Defaults to "Drag to reorder": the name names
   * the gesture the grip affords, while the gesture itself stays with the host
   * (see the view's docs).
   */
  accessibilityLabel?: string;
};

/**
 * DragHandleView (#1012, DS #1137 migration): the DS-rendered drag handle for
 * reorderable rows, copied from the DS view source into @eciperay/client with
 * MealPlanDetailPage (host-copy tranche 1) — that page is its only host
 * consumer, so it travels with it as an internal module and is not a package
 * export.
 */
/**
 * Two DS internals the original composes are not package root exports in the
 * pinned @spudly/ui, so the copy renders them directly: the GripIcon glyph —
 * Feather's grip-vertical element data (six stroked circles, r 1, on the 24x24
 * viewBox) drawn through react-native-svg with the DS Icon base's stroke
 * treatment (2px, round caps and joins, no fill) — and the platform
 * accessibility props (next block).
 */
/**
 * The props mirror the DS platformAccessibilityProps translation for the image
 * role: web gets role "img" + aria-label; native gets accessibilityRole "image"
 * + accessibilityLabel.
 */
/**
 * DragHandleView (#878): the DS-rendered drag handle for reorderable rows —
 * ONLY the grip visual (the six-dot GripIcon centered in its slot), under
 * Stephen's 2026-11-26 boundary revision on #878: the design system owns the
 * handle visual, hosts keep drag behavior. The view renders no listeners, takes
 * no drag props, and the design system takes no drag library dependency.
 */
/**
 * A host's drag container supplies the activator behavior around (or instead
 * of, through the list views' `renderDragHandle` override) this visual.
 */
/**
 * The grip is exposed to assistive tech as a labeled image: the surrounding
 * drag activator is the host's element, so this view claims no interactive role
 * of its own.
 */
export const DragHandleView: FC<DragHandleViewProps> = props => {
  const accessibilityLabel = props.accessibilityLabel ?? 'Drag to reorder';
  /* v8 ignore start -- platform ternary: the client Jest environment is web (react-native-web), so the native arm cannot execute here; it is exercised by the native host's tests */
  const accessibilityProps = isWeb
    ? ({'role': 'img', 'aria-label': accessibilityLabel} as const)
    : ({accessibilityRole: 'image', accessibilityLabel} as const);
  /* v8 ignore stop */
  return (
    <Center {...accessibilityProps}>
      <Svg
        width={24}
        height={24}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <Circle
          cx="9"
          cy="5"
          r="1"
        />
        <Circle
          cx="15"
          cy="5"
          r="1"
        />
        <Circle
          cx="9"
          cy="12"
          r="1"
        />
        <Circle
          cx="15"
          cy="12"
          r="1"
        />
        <Circle
          cx="9"
          cy="19"
          r="1"
        />
        <Circle
          cx="15"
          cy="19"
          r="1"
        />
      </Svg>
    </Center>
  );
};
