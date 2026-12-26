/**
 * CircledStepButton (#1016, DS #1137): copied into the host with
 * RecipeDetailPage — the widget is internal to the DS NumberStepper and is
 * not exported from @spudly/ui's widgets barrel in 20.0.0. Behavior preserved
 * verbatim from the DS source.
 */
import type {FC} from 'react';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {tokens} from '@spudly/ui/tokens/tokens';
import {Icon, type IconComponentProps, type IconElement} from '@spudly/ui/icons/Icon';

import {platformAccessibilityProps} from './platformAccessibility.js';

/** Feather minus-circle element data (feathericons/feather, MIT) — copied from the DS MinusCircleIcon, which is not a @spudly/ui barrel export. */
const minusCircleElements: IconElement[] = [
  {kind: 'circle', cx: '12', cy: '12', r: '10'},
  {kind: 'line', x1: '8', y1: '12', x2: '16', y2: '12'},
];

const MinusCircleIcon: FC<IconComponentProps> = props => {
  return <Icon elements={minusCircleElements} {...props} />;
};

/** Feather plus-circle element data (feathericons/feather, MIT) — copied from the DS PlusCircleIcon. */
const plusCircleElements: IconElement[] = [
  {kind: 'circle', cx: '12', cy: '12', r: '10'},
  {kind: 'line', x1: '12', y1: '8', x2: '12', y2: '16'},
  {kind: 'line', x1: '8', y1: '12', x2: '16', y2: '12'},
];

const PlusCircleIcon: FC<IconComponentProps> = props => {
  return <Icon elements={plusCircleElements} {...props} />;
};

/**
 * One circled step button (the `circledOutlineButtons` form):
 * a ≥44px press target carrying ONLY the Feather circled glyph
 * (minus-circle / plus-circle at 36px) — no button frame, fill,
 * or border, so the circle Stephen asked for is the glyph's own
 * (PR #1071 review, 2026-12-05). Press handling mirrors the
 * RatingStars press form: the handler cancels the event's
 * default, and the target is keyboard-operable on web (a focus
 */

/*
 * stop with Enter/Space activation, no held-key repeats). A
 * disabled step (at the min/max bound, or a disabled stepper)
 * dims and never activates.
 */
export const CircledStepButton: FC<{
  /** Which step this button performs: "decrease" renders the minus-circle glyph, "increase" the plus-circle glyph. */
  direction: "decrease" | "increase";
  /** Whether the step is unavailable (a disabled stepper, or the value already at the bound this direction steps toward): the button dims, leaves the tab order, and never activates. */
  disabled: boolean;
  /** The button's accessible name, announced by assistive technology in place of the glyph, which carries no text of its own. */
  accessibilityLabel: string;
  /** Called when the button is pressed or activated with Enter/Space; never called while `disabled`. */
  onPress: () => void;
}> = ({
  direction,
  disabled,
  accessibilityLabel,
  onPress,
}) => {
  const handlePress = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    if (!disabled) {
      onPress();
    }
  };
  const handleKeyDown = (event: {
    key: string;
    preventDefault: () => void;
    repeat?: boolean;
  }) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!event.repeat && !disabled) {
        onPress();
      }
    }
  };
  const Glyph = direction === "decrease" ? MinusCircleIcon : PlusCircleIcon;
  return (
    <Col
      center
      middle
      minWidth={44}
      minHeight={44}
      cursor={disabled ? undefined : "pointer"}
      opacity={disabled ? 0.5 : 1}
      onPress={handlePress}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={handleKeyDown}
      {...platformAccessibilityProps({
        accessibilityRole: "button",
        accessibilityLabel,
        accessibilityState: { disabled },
      })}
    >
      <Glyph size={36} color={tokens.colors.gray.gray10} />
    </Col>
  );
};

