import {Col} from '@spudly/ui/widgets/layout/Col';
import type {FC, ReactNode} from 'react';
import {isWeb} from 'tamagui';

export type RecipeDetailFrameProps = {
  /** The content the frame fills its surface column with. */
  children: ReactNode;
};

/**
 * The RecipeDetailPage fixed-shell frame, inlined from the
 * retired ScreenShell (#741 — its only page consumer): a
 * full-height, surface-filled column for the states that pin
 * their own chrome above a ScrollRegion (the loading
 * skeleton and the owner form). Its own module (#1016) so
 * both platform branches are directly testable.
 */
export const RecipeDetailFrame: FC<RecipeDetailFrameProps> = ({children}) => {
  // Platform split (#547, Stephen's page-scroll model): on
  // native the frame's `flex: 1` (Col's grow shrink) fills the
  // bounded frame BigFooterShell's "content" mode provides;
  // on web the document scrolls the whole page, so the frame
  // renders as a plain growing surface column (grow only) —
  // `flex: 1`'s zero basis collapsed it inside
  // BigFooterShell's unbounded space-between column, leaving
  // the footer at the viewport's bottom edge while the
  // content overflowed past it (PR #556's audit).
  if (isWeb) {
    return (
      <Col
        grow
        backgroundColor="$surface"
      >
        {children}
      </Col>
    );
  }
  return (
    <Col
      grow
      shrink
      backgroundColor="$surface"
    >
      {children}
    </Col>
  );
};
