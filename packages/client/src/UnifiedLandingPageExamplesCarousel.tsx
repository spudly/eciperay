/* eslint-disable max-lines -- single cohesive carousel (rotation, pause, swipe, and navigation in one definition); splitting it would scatter one widget across files (#902 T4) */
import {useEffect, useRef, useState, type FC} from 'react';
import {isWeb} from 'tamagui';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Card} from '@spudly/ui/widgets/layout/Card';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {Text} from '@spudly/ui/widgets/data/Text';
import {tokens} from '@spudly/ui/tokens/tokens';

import type {UnifiedLandingPageFeatureExample} from './UnifiedLandingPageTypes.js';

const pageCopy = {
  previousLabel: 'Previous',
  nextLabel: 'Next',
};

export type UnifiedLandingPageExamplesCarouselProps = {
  /** The carousel's accessible name. */
  label: string;
  /** The examples to show, one slide per example in array order. */
  examples: UnifiedLandingPageFeatureExample[];
};

const AUTO_ADVANCE_MS = 6000;
const SWIPE_THRESHOLD_PX = 40;

/**
 * The DS platformAccessibilityProps helper and groupRoleProps are not
 * package root exports in the pinned @spudly/ui, so this copy mirrors
 * their translation for the two shapes the carousel uses (the
 * DragHandleView tranche-1 precedent): web gets role/aria props, native
 * gets the RN accessibility props.
 */
/* v8 ignore start -- platform arm: the client Jest environment is web, so the native arm cannot execute here */
const groupRoleProps = isWeb ? ({role: 'group'} as const) : ({} as const);

type CarouselA11yInput = {
  accessibilityLabel?: string;
  accessibilityRole?: string;
  accessibilityState?: {selected?: boolean};
};

const platformAccessibilityProps = (
  input: CarouselA11yInput,
): Record<string, unknown> => {
  if (!isWeb) {
    return {...input};
  }
  const translated: Record<string, unknown> = {};
  if (input.accessibilityLabel !== undefined) {
    translated['aria-label'] = input.accessibilityLabel;
  }
  if (input.accessibilityRole !== undefined) {
    translated['role'] = input.accessibilityRole;
  }
  if (input.accessibilityState?.selected !== undefined) {
    translated['aria-selected'] = input.accessibilityState.selected;
  }
  return translated;
};
/* v8 ignore stop */

function webPrefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(webPrefersReducedMotion);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
      return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      setReduced(query.matches);
    };
    onChange();
    query.addEventListener('change', onChange);
    return () => {
      query.removeEventListener('change', onChange);
    };
  }, []);
  return reduced;
}

/**
 * The example carousel inside one UnifiedLandingPage showcase: one slide
 * per example, auto-rotating on a steady interval unless the user prefers
 * reduced motion. Rotation pauses while the user is interacting. Manual
 * navigation: swipe/drag, the Previous/Next buttons, and the dots.
 * Internal to the page — never exported from the package root.
 */
export const UnifiedLandingPageExamplesCarousel: FC<
  UnifiedLandingPageExamplesCarouselProps
> = ({label, examples}) => {
  const [index, setIndex] = useState(0);
  const [interacting, setInteracting] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const dragStartX = useRef<number | null>(null);
  const count = examples.length;
  const active = examples[Math.min(index, Math.max(count - 1, 0))] ?? examples[0];

  useEffect(() => {
    if (count < 2 || interacting || reducedMotion) return;
    const timer = setInterval(() => {
      setIndex(current => (current + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => {
      clearInterval(timer);
    };
  }, [count, interacting, reducedMotion, index]);

  if (!active || count === 0) return null;
  const activeIndex = examples.indexOf(active);
  const goTo = (next: number) => {
    setIndex(((next % count) + count) % count);
  };
  const settleDrag = (endX: number | null) => {
    const startX = dragStartX.current;
    dragStartX.current = null;
    setInteracting(false);
    if (startX === null || endX === null) return;
    const delta = endX - startX;
    if (delta <= -SWIPE_THRESHOLD_PX) goTo(activeIndex + 1);
    else if (delta >= SWIPE_THRESHOLD_PX) goTo(activeIndex - 1);
  };
  const positionLabel = `Example ${activeIndex + 1} of ${count}`;
  const pause = () => {
    setInteracting(true);
  };
  const resume = () => {
    setInteracting(false);
  };

  return (
    <Col
      gap="m"
      {...groupRoleProps}
      {...platformAccessibilityProps({accessibilityLabel: label})}
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={resume}
    >
      <Col
        onResponderGrant={(event: {nativeEvent?: {pageX?: number}}) => {
          pause();
          const pageX = event.nativeEvent?.pageX;
          dragStartX.current = typeof pageX === 'number' ? pageX : null;
        }}
        onResponderRelease={(event: {nativeEvent?: {pageX?: number}}) => {
          const pageX = event.nativeEvent?.pageX;
          settleDrag(typeof pageX === 'number' ? pageX : null);
        }}
      >
        <Card variant="muted">
          <Text variant="label">{active.label}</Text>
          <Text>{active.prompt}</Text>
          {active.result ? <Text color="$textMuted">{active.result}</Text> : null}
        </Card>
      </Col>
      {count > 1 ? (
        <Row middle between gap="m">
          <Button
            ghost
            onPress={() => {
              goTo(activeIndex - 1);
            }}
            accessibilityLabel={`Previous example: ${label}`}
          >
            {pageCopy.previousLabel}
          </Button>
          <Row gap="s" middle>
            {examples.map((example, dotIndex) => (
              <Row
                key={example.label}
                width={tokens.spacing[2]}
                height={tokens.spacing[2]}
                borderRadius={tokens.radii.full}
                backgroundColor={
                  dotIndex === activeIndex ? '$primary' : tokens.colors.gray.gray4
                }
                onPress={() => {
                  goTo(dotIndex);
                }}
                tabIndex={0}
                onKeyDown={(event: {key: string; preventDefault: () => void}) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    goTo(dotIndex);
                  }
                }}
                {...platformAccessibilityProps({
                  accessibilityRole: 'button',
                  accessibilityLabel: `Show example ${dotIndex + 1} of ${count}: ${example.label}`,
                  accessibilityState: {selected: dotIndex === activeIndex},
                })}
              />
            ))}
          </Row>
          <Button
            ghost
            onPress={() => {
              goTo(activeIndex + 1);
            }}
            accessibilityLabel={`Next example: ${label}`}
          >
            {pageCopy.nextLabel}
          </Button>
        </Row>
      ) : null}
      <Text color="$textMuted">{positionLabel}</Text>
    </Col>
  );
};
