import type {FC} from 'react';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {Text} from '@spudly/ui/widgets/data/Text';
import {tokens} from '@spudly/ui/tokens/tokens';

/**
 * DetailRow (#1012, DS #1137 migration): the label/value detail row
 * MealPlanDetailPage's nutrition-goal rows render through, copied from the DS
 * view source into @eciperay/client with that page (host-copy tranche 1) — it
 * serves only that page, so it travels with it as an internal module and is not
 * a package export.
 */

export type DetailRowProps = {
  /** The row's label, rendered muted on the leading edge. */
  label: string;
  /** The row's value, rendered on the trailing edge. */
  value: string;
};

/**
 * Label/value detail row: a muted label on the leading edge and its value on
 * the trailing edge, over a hairline — the row shape of a detail screen's facts
 * (MealPlanDetailPage's nutrition-goal progress rows render through it). It is
 * a view, not a widget (#715): a single-consumer detail-screen composition
 * whose layout travels with it as view-level composition. The label takes
 * Text's `hint` treatment and the value the same small size at the default
 * tone; the hairline and the row's vertical padding live here so pages
 */
/** Compose rows without styling them (#119). */
export const DetailRow: FC<DetailRowProps> = ({label, value}) => {
  return (
    <Row
      between
      borderBottomWidth={1}
      borderBottomColor={tokens.colors.gray.gray2}
      py="s"
    >
      <Text variant="hint">{label}</Text>
      <Text fontSize={tokens.typography.fontSize.sm}>{value}</Text>
    </Row>
  );
};
