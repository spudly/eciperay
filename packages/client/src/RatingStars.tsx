/**
 * RatingStars (#1016, DS #1137): copied into the host with RecipeDetailPage —
 * the widget is not exported from @spudly/ui's widgets barrel in 20.0.0, so
 * the host copies it with its only host consumer, behavior preserved verbatim
 * from the DS source.
 */
import type {FC} from 'react';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {Text} from '@spudly/ui/widgets/data/Text';
import {tokens} from '@spudly/ui/tokens/tokens';
import {Svg, Text as SvgText} from 'react-native-svg';

import {platformAccessibilityProps} from './platformAccessibility.js';

const STAR_STEPS = [1, 2, 3, 4, 5] as const;
const STAR_GLYPH = '★';

/** Glyph size steps: `sm` and `lg` flank the default reading
 * size so two rows set at different steps read as deliberately
 * different weights (the recipe hero's large personal row over
 * its small community row, #1067 — roughly 2× apart).
 *
 * @public — part of the component's public props surface
 * (RatingStarsProps), consumed through the pages that compose
 * RatingStars, so knip cannot trace its consumers. */
export type RatingStarsSize = "sm" | "md" | "lg";

const STAR_FONT_SIZES: Record<RatingStarsSize, number> = {
  sm: tokens.typography.fontSize.sm,
  md: tokens.typography.fontSize.lg,
  lg: tokens.typography.fontSize["3xl"],
};

type RatingStarsBase = {
  /** Display rating, 0–5, or null/absent when unrated. The app
   * computes it by its display-rating rule; the composition
   * renders it and never formats it into text. */
  rating?: number | null | undefined;
  /** Glyph size step; defaults to the reading size (`md`). */
  size?: RatingStarsSize | undefined;
  /** Display form only: render an unrated value as a single
   * gray star instead of the five-glyph row, matching the
   * press form's unrated shape. For overlays where five empty
   * glyphs would read as a zero rating (the recipe hero's
   * personal row, #1067); list rows leave it off — their
   * five-glyph row is the alignment other rows share. */
  collapseWhenUnrated?: boolean | undefined;
  /** Render each glyph with a dark outline so the stars stay
   * readable over photography (the recipe hero overlay,
   * Stephen's PR #1071 review, 2026-12-06: the amber/gray
   * fills alone washed out against the photo). */
  outlined?: boolean | undefined;
};

/** The `outlined` glyph treatment (#1087): the ★ itself,
 * drawn as SVG text with a real dark stroke — not a drop
 * shadow — so the glyph's edge stays crisp and legible
 * over light and dark photography alike, on web and
 * native alike. The glyph stays a ★ character in the
 * rendered output (an SVG path renders no character at
 * all, which is what hid the outlined stars from the
 * pages' rendered-output star counts — the RecipeDetail
 * way the plain text glyph centers in its row. */

/*
 * #1067 tests count ★ in the SSR HTML and saw 0 outlined
 * stars when this glyph was a path). The baseline sits
 * at 0.82 of the box so the glyph's ink, which hangs
 * from the baseline, centers in the square SVG box the
 * way the plain text glyph centers in its row. */
const OutlinedStarGlyph: FC<{ size: RatingStarsSize; fill: string }> = ({ size, fill }) => {
  const px = STAR_FONT_SIZES[size];
  return (
    <Svg width={px} height={px} aria-hidden>
      <SvgText
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- react-native-svg geometry props position the element itself; the transform-prop replacement would change the rendered geometry
        x={px / 2}
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- react-native-svg geometry props position the element itself; the transform-prop replacement would change the rendered geometry
        y={px * 0.82}
        fontSize={px}
        fill={fill}
        stroke={tokens.colors.gray.gray10}
        strokeWidth={1.5}
        textAnchor="middle"
      >
        {STAR_GLYPH}
      </SvgText>
    </Svg>
  );
};

export type RatingStarsProps =
  | (RatingStarsBase & { onPress?: undefined; accessibilityLabel?: string | undefined })
  | (RatingStarsBase & { onPress: () => void; accessibilityLabel: string });

/**
 * A five-star display rating in the DS star language (the
 * StarRatingInput glyph treatment at reading size): ★ in
 * warning amber when filled, gray when not. The rating is a
 * display average as often as a personal star count, so the
 * stars fill by rounding to the nearest whole star. No
 * lineHeight is set on the glyphs (the #162 containment rule).
 *
 */

/*
 * With `onPress` the stars become the button for an action on
 * the rated item — a list row whose rating is its log-cook
 * control is the shape this serves. A rated item renders its
 * five stars as the button; an unrated item renders a single
 * unfilled star, no text — one glyph, same tone. The press
 * handler cancels the click's default action before firing:
 * the control typically renders inside a link (a row's text
 */

/*
 * target), and on web the platform press handling stops the
 * click's propagation but does not cancel its default, so
 * without the cancellation the wrapping anchor would also
 * navigate. On native the call is inert — the innermost press
 * target wins the responder. The button form requires its
 * accessible name in the type (the stars alone would announce
 * as a rating, not as the action they trigger), and it is
 */

/*
 * keyboard-operable on web: a focus stop with Enter/Space
 * activation (the CardRow pattern — a plain stack with onPress
 * is not a tab stop).
 */
export const RatingStars: FC<RatingStarsProps> = props => {
  if (!props.onPress) {
    const size = props.size ?? "md";
    const unrated =
      props.rating === null || props.rating === undefined || props.rating <= 0;
    const display =
      props.collapseWhenUnrated && unrated ? (
        props.outlined ? (
          <OutlinedStarGlyph size={size} fill={tokens.colors.gray.gray4} />
        ) : (
          <Text style={{ fontSize: STAR_FONT_SIZES[size], color: tokens.colors.gray.gray4 }}>★</Text>
        )
      ) : (
        <RatingStarRow rating={props.rating} size={size} outlined={props.outlined} />
      );
    // Display form with a label (#1430): the glyphs alone carry no
    // accessible name — the outlined hero star read as an unnamed
    // icon in the page structure — so a labelled display renders as
    // one image with that name (web role "img" / native image role
    // via the platform props), and the glyphs inside stay purely
    // visual. Unlabelled displays render exactly as before.
    return props.accessibilityLabel ? (
      <Col
        {...platformAccessibilityProps({
          accessibilityRole: "image",
          accessibilityLabel: props.accessibilityLabel,
        })}
      >
        {display}
      </Col>
    ) : (
      display
    );
  }
  const { rating, onPress, accessibilityLabel, outlined } = props;
  const size = props.size ?? "md";
  const handlePress = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    onPress();
  };
  const handleKeyDown = (event: { key: string; preventDefault: () => void; repeat?: boolean }) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      // A held key repeats keydown — activate once, not per repeat.
      if (!event.repeat) onPress();
    }
  };
  return (
    // Touch-target geometry for the pressable form: a ≥44dp
    // target centering its glyphs (the StarRatingInput
    // precedent).
    <Col
      center
      middle
      minWidth={44}
      minHeight={44}
      cursor="pointer"
      onPress={handlePress}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      {...platformAccessibilityProps({
        accessibilityRole: "button",
        accessibilityLabel,
      })}
    >
      {rating !== null && rating !== undefined && rating > 0 ? (
        <RatingStarRow rating={rating} size={size} outlined={outlined} />
      ) : outlined ? (
        <OutlinedStarGlyph size={size} fill={tokens.colors.gray.gray4} />
      ) : (
        <Text style={{ fontSize: STAR_FONT_SIZES[size], color: tokens.colors.gray.gray4 }}>★</Text>
      )}
    </Col>
  );
};

/** The five glyphs themselves, filled by the rounded rating. */
const RatingStarRow: FC<{
  rating?: number | null | undefined;
  size: RatingStarsSize;
  outlined?: boolean | undefined;
}> = ({
  rating,
  size,
  outlined,
}) => {
  const filled =
    rating !== null && rating !== undefined && rating > 0
      ? Math.min(5, Math.max(1, Math.round(rating)))
      : 0;
  return (
    <Row gap="xs" middle>
      {STAR_STEPS.map((star) =>
        outlined ? (
          <OutlinedStarGlyph
            key={star}
            size={size}
            fill={star <= filled ? tokens.colors.warning.warning6 : tokens.colors.gray.gray4}
          />
        ) : (
          <Text
            key={star}
            style={{
              fontSize: STAR_FONT_SIZES[size],
              color: star <= filled ? tokens.colors.warning.warning6 : tokens.colors.gray.gray4,
            }}
          >
            {STAR_GLYPH}
          </Text>
        ),
      )}
    </Row>
  );
};
