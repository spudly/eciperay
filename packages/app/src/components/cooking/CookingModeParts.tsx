import type {CookingModePageProps} from '@eciperay/client';
import {useState} from 'react';

// The shell's responder event type comes from the DS page prop contract
// itself: the react-native GestureResponderEvent the host imports resolves
// to a structurally different event shape than the one @spudly/ui was built
// against, so deriving the handler type from CookingModePageProps keeps the
// host callbacks assignable to the page by construction.
type ResponderHandler = NonNullable<CookingModePageProps['onResponderGrant']>;
type ResponderEvent = Parameters<ResponderHandler>[0];

/**
 * Host remnants for cooking mode after the @spudly/ui 6.x migration.
 *
 * The step presentation itself is now the DS CookingModePage: it composes the
 * step overlay, the scaled-ingredients panel, StepDots and PrevNextNav
 * internally, so the old StepDisplay / NavButtons / CookingModeDoneButton /
 * ScaledIngredientsList composition is deleted — the screen passes the page its
 * step state, pre-composed ingredients heading/lines, and callbacks.
 *
 * What stays here is only what the page contract cannot express:
 *
 * - The swipe navigation logic (gestures are host behavior; the page
 *   deliberately has no swipe navigation). The shell itself is the DS
 *   page's own SwipeShellView frame (#982): @spudly/ui 17 removed the
 *   SwipeShellView root export (DS #1046), and CookingModePage now
 *   takes the host's responder handlers directly as props, so the
 *   host shell wrapper is deleted (v17 adoption for #891).
 *
 * The cook-log shell that used to live here is gone (#664): the DS
 * CookingModePage renders its cook-log form itself from the host's
 * `cookLogForm` data prop, replacing the step view, so no host shell or
 * local form remains for that state.
 */

/* istanbul ignore next -- swipe gesture handlers; tested via button navigation; not simulatable in RNTL */
export const useSwipeNav = (onNext: () => void, onPrev: () => void) => {
  const [startX, setStartX] = useState(0);
  const onStart: ResponderHandler = (e: ResponderEvent) => {
    setStartX(e.nativeEvent.pageX);
  };
  const onEnd: ResponderHandler = (e: ResponderEvent) => {
    const delta = startX - e.nativeEvent.pageX;
    if (delta > 50) {
      onNext();
    }
    if (delta < -50) {
      onPrev();
    }
  };
  return {onStart, onEnd};
};
