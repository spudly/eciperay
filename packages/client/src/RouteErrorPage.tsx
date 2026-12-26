import type {FC} from 'react';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextLink} from '@spudly/ui/widgets/actions/TextLink';
import {useVoice} from '@spudly/ui/voice/Voice';

/**
 * RouteErrorPage (#1019, DS #1137 migration): the router's fallback page and
 * its ONLY host module — the full implementation is copied from the DS page
 * source into @eciperay/client (host-copy tranche 2) so the DS original can
 * be deleted and page changes no longer wait on a DS release.
 */
/**
 * RouteErrorPage (#438 Part 3): the router's fallback page — the not-found
 * and unexpected-error states a route boundary renders — as a page, so hosts
 * no longer compose ScreenContainer / Text / TextLink for it themselves.
 */
/**
 * The copy is the page's own generic wording per variant, read from the
 * voice object (#539) and overridable by the host; the way home crosses as
 * an href, not a press callback — it navigates (#248).
 */
export type RouteErrorPageVariant = 'notFound' | 'error';

export type RouteErrorPageProps = {
  /** The page footer data (#410): one footer object supplied by the host. */
  footer?: BigFooterData;
  /** Which error the route hit — notFound or error. */
  variant: RouteErrorPageVariant;
  /** Optional override for the error heading. */
  title?: string;
  /** Optional override for the error body text. */
  message?: string;
  /** The home destination (#248: navigation crosses as an href). */
  homeHref?: string;
  /** Label for the home link that points at `homeHref`. */
  homeLabel?: string;
  /**
   * An optional recovery action (#765), as data: the host supplies the label
   * and a press callback — a retry acts in place, so it takes the callback
   * form (#248), never an href. When present, a Button renders alongside the
   * home link; when absent, rendering is unchanged.
   */
  action?: {label: string; onPress: () => void};
};

export const RouteErrorPage: FC<RouteErrorPageProps> = ({
  variant,
  title: titleProp,
  message: messageProp,
  homeHref = '/',
  homeLabel: homeLabelProp,
  footer,
  action,
}) => {
  const voice = useVoice();
  const defaultTitle =
    variant === 'notFound'
      ? voice.routeErrorPage.notFoundTitle
      : voice.routeErrorPage.errorTitle;
  const defaultMessage =
    variant === 'notFound'
      ? voice.routeErrorPage.notFoundMessage
      : voice.routeErrorPage.errorMessage;
  const title = titleProp ?? defaultTitle;
  const message = messageProp ?? defaultMessage;
  const homeLabel = homeLabelProp ?? voice.routeErrorPage.homeLabel;
  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer variant="padded">
        <Col gap="xxl">
          <Text variant="heading">{title}</Text>
          <Text variant="body">{message}</Text>
          {action ? (
            <Button onPress={action.onPress}>{action.label}</Button>
          ) : null}
          <TextLink href={homeHref}>{homeLabel}</TextLink>
        </Col>
      </ScreenContainer>
    </BigFooterShell>
  );
};
