import type {FC, ReactNode} from 'react';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {SectionCard} from '@spudly/ui/widgets/content/SectionCard';
import {Spinner} from '@spudly/ui/widgets/feedback/Spinner';
import {Text} from '@spudly/ui/widgets/data/Text';
import type {BigFooterData, BigFooterShellHeader} from '@spudly/ui/widgets/content/BigFooter';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import {useVoice} from '@spudly/ui/voice/Voice';
import type {Voice} from '@spudly/ui/voice/Voice';

/**
 * PayPage (#1015, DS #1137 migration): the checkout- completion page and its
 * ONLY host module (Stephen, 2026-12-09: one host copy per migrated page) — the
 * full implementation is copied from the DS page source into @eciperay/client
 * (host-copy tranche 1) so the DS original can be deleted (the migration's step
 * 5) and page changes no longer wait on a DS release. The host keeps the
 * payment provider session; the outcome crosses as the status union.
 */

/**
 * PayPage (#438 Part 3): the checkout-completion page — the card a payment
 * provider integration lands on to open its checkout window — as a page, so
 * hosts no longer compose ScreenContainer / SectionCard / Text / Button /
 * Spinner for it themselves (the eciperay audit's coverage disposition for
 * those specifiers).
 *
 * The provider session stays with the host: it opens the
 */
/**
 * Checkout window from the transaction it was handed and reports the outcome as
 * the `status` union. The page owns the states' presentation and the generic
 * copy, read from the voice object (#539 — the copy names no brand, so both
 * apps share the page); the way out of the terminal states crosses as intents
 * (`onRetryPress`), and home is an href (`homeHref`) because it navigates, with
 * the home button's label supplied by the host because it
 */
/** Names the host's home. */
export type PayPageStatus =
  'unconfigured' | 'needs-transaction' | 'opening' | 'closed' | 'error';

export type PayPageProps = {
  /**
   * The page footer data (#410): one footer object supplied by the host; see
   * BigFooter.
   */
  footer?: BigFooterData;
  /**
   * The page header data (#857): when supplied, the shell renders the full
   * AppTopBar above the content.
   */
  header?: BigFooterShellHeader;
  /**
   * Where the payment flow currently stands — unconfigured, needs-transaction,
   * opening, closed, or error; the page renders the state matching it.
   */
  status: PayPageStatus;
  /** Reopen the checkout window (the closed and error states). */
  onRetryPress?: () => void;
  /**
   * Leave for the host's home (the needs-transaction state): an href, because
   * it navigates.
   */
  homeHref?: string;
  /**
   * The home button's label; it names the host's home, so it defaults to the
   * voice slot and the host may override it.
   */
  homeLabel?: string;
};

type PayPageCopy = {title: string; body: string | undefined};

function payPageCopy(
  status: PayPageStatus,
  payPage: Voice['payPage'],
): PayPageCopy {
  if (status === 'needs-transaction') {
    return {
      title: payPage.needsTransactionTitle,
      body: payPage.needsTransactionBody,
    };
  }
  if (status === 'unconfigured') {
    return {title: payPage.title, body: payPage.unconfiguredBody};
  }
  if (status === 'closed') {
    return {title: payPage.title, body: payPage.closedBody};
  }
  if (status === 'error') {
    return {title: payPage.title, body: payPage.errorBody};
  }
  return {title: payPage.title, body: undefined};
}

export const PayPage: FC<PayPageProps> = ({
  status,
  onRetryPress,
  homeHref,
  homeLabel: homeLabelProp,
  footer,
  header,
}) => {
  const voice = useVoice();
  const copy = payPageCopy(status, voice.payPage);
  const homeLabel = homeLabelProp ?? voice.payPage.homeLabel;
  const retryLabel =
    status === 'closed'
      ? voice.payPage.reopenLabel
      : voice.payPage.retryLabel;
  let bodyContent: ReactNode = null;
  if (status === 'error' && copy.body) {
    bodyContent = (
      <Alert
        severity="error"
        message={copy.body}
      />
    );
  } else if (copy.body) {
    bodyContent = <Text variant="body">{copy.body}</Text>;
  }
  return (
    <BigFooterShell
      footer={footer}
      header={header}
    >
      <ScreenContainer variant="padded">
        <SectionCard
          title={copy.title}
          variant="elevated"
        >
          <Col gap="xxl">
            {status === 'opening' ? (
              <>
                <Spinner label={voice.payPage.openingLabel} />
                <Text variant="body">{voice.payPage.openingMessage}</Text>
              </>
            ) : (
              <>
                {bodyContent}
                {(status === 'needs-transaction' ||
                  status === 'unconfigured') &&
                homeHref ? (
                  <Button
                    variant="primary"
                    href={homeHref}
                  >
                    {homeLabel}
                  </Button>
                ) : null}
                {(status === 'closed' || status === 'error') && onRetryPress ? (
                  <Button
                    variant="primary"
                    onPress={onRetryPress}
                  >
                    {retryLabel}
                  </Button>
                ) : null}
              </>
            )}
          </Col>
        </SectionCard>
      </ScreenContainer>
    </BigFooterShell>
  );
};
