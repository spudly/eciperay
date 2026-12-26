import type {FC} from 'react';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {CheckboxField} from '@spudly/ui/widgets/form/CheckboxField';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {LoadingListItem} from '@spudly/ui/widgets/feedback/LoadingListItem';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {Text} from '@spudly/ui/widgets/data/Text';
import {EmptyState} from '@spudly/ui/views/shared/EmptyState';
import {LoadingScope} from '@spudly/ui/contexts/LoadingScope';

const pageCopy = {
  title: 'Shopping list',
  emptyTitle: 'No items on this list.',
  optionalLabel: 'optional',
  separator: ' · ',
};

/**
 * ShoppingListPage (#1020, DS #1137 migration): a meal plan's shopping list
 * and its ONLY host module — the full implementation is copied from the DS
 * page source into @eciperay/client (host-copy tranche 2) so the DS
 * original can be deleted and page changes no longer wait on a DS release.
 */
/**
 * ShoppingListPage (#125, B3b): a meal plan's shopping list — the split view
 * half of Eciperay's `ShoppingListView`. The app screen keeps the
 * shopping-list query and the checked state; this view renders lines and
 * reports toggles.
 */
/**
 * Check-off state is controlled: each line carries its own `isChecked`, and
 * `onToggleLine(key)` reports the toggle intent. The app screen owns the
 * set (session-only today).
 */
/**
 * Lines are view-models: the quantity crosses pre-composed
 * (`quantityLabel`), so the view renders the line without knowing the app's
 * quantity types.
 */
/**
 * States: while `loading`, the list region renders skeleton rows (#278):
 * the title stays rendered and the list holds exactly 3 dummy rows. An
 * empty list renders the DS EmptyState with the app's message.
 */
export type ShoppingListPageLine = {
  key: string;
  name: string;
  /** Pre-composed quantity ("2 lb"); omit or pass null when none. */
  quantityLabel?: string | null;
  isOptional?: boolean;
  isChecked: boolean;
};

export type ShoppingListPageProps = {
  /** The page footer data (#410): one footer object supplied by the host. */
  footer?: BigFooterData;
  /** The shopping list's lines, in display order. */
  lines: ShoppingListPageLine[];
  /** Whether the host is still loading the list. */
  loading?: boolean;
  /** Toggles the checked state of the line with this key. */
  onToggleLine: (key: string) => void;
};

// The dummy skeleton rows for the loading list (#278): exactly
// 3, from a frozen module-level constant — never generated per
// render (the CheckboxSelectList convention).
const LOADING_LINE_KEYS = ['loading-1', 'loading-2', 'loading-3'] as const;

export const ShoppingListPage: FC<ShoppingListPageProps> = ({
  lines,
  loading = false,
  onToggleLine,
  footer,
}) => {
  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer>
        <Col gap="xxl">
          <Text variant="title">{pageCopy.title}</Text>
          {loading ? (
            <LoadingScope active>
              <Col>
                {LOADING_LINE_KEYS.map(key => (
                  <LoadingListItem key={key} />
                ))}
              </Col>
            </LoadingScope>
          ) : lines.length === 0 ? (
            <EmptyState title={pageCopy.emptyTitle} />
          ) : (
            <Col>
              {lines.map(line => (
                <CheckboxField
                  key={line.key}
                  label={line.name}
                  detail={
                    [
                      line.quantityLabel,
                      line.isOptional ? pageCopy.optionalLabel : null,
                    ]
                      .filter(Boolean)
                      .join(pageCopy.separator) || null
                  }
                  separator
                  strikeWhenChecked
                  checked={line.isChecked}
                  onCheckedChange={() => {
                    onToggleLine(line.key);
                  }}
                />
              ))}
            </Col>
          )}
        </Col>
      </ScreenContainer>
    </BigFooterShell>
  );
};
