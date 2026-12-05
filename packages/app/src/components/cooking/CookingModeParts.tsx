import {SwipeShellView} from '@spudly/ui';
import type {SwipeShellViewProps} from '@spudly/ui';
import type {ReactNode} from 'react';
import {useState} from 'react';

// The shell's responder event type comes from the DS prop contract itself:
// the react-native GestureResponderEvent the host imports resolves to a
// structurally different event shape than the one @spudly/ui was built
// against, so deriving the handler type from SwipeShellViewProps keeps the
// host callbacks assignable to the shell by construction.
type ResponderHandler = NonNullable<SwipeShellViewProps['onResponderGrant']>;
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
 *   SwipeShellView (#982): the flex-fill frame forwarding the host's
 *   responder callbacks.
 *
 * The cook-log shell that used to live here is gone (#664): the DS
 * CookingModePage renders its cook-log form itself from the host's
 * `cookLogForm` data prop, replacing the step view, so no host shell or
 * local form remains for that state.
 */

export const CookingModeShell = ({
  children,
  onResponderGrant,
  onResponderRelease,
}: {
  children: ReactNode;
  onResponderGrant?: ResponderHandler;
  onResponderRelease?: ResponderHandler;
}) => (
  <SwipeShellView
    onResponderGrant={onResponderGrant}
    onResponderRelease={onResponderRelease}
  >
    {children}
  </SwipeShellView>
);

/* istanbul ignore next -- swipe gesture handlers; tested via button navigation; not simulatable in RNTL */
export const useSwipeNav = (onNext: () => void, onPrev: () => void) => {
  const [startX, setStartX] = useState(0);
  const onStart = (e: ResponderEvent) => {
    setStartX(e.nativeEvent.pageX);
  };
  const onEnd = (e: ResponderEvent) => {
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
