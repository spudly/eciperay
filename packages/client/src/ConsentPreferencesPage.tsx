import type {FC} from 'react';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData, BigFooterShellHeader} from '@spudly/ui/widgets/content/BigFooter';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {ButtonRow} from '@spudly/ui/widgets/actions/ButtonRow';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {SectionCard} from '@spudly/ui/widgets/content/SectionCard';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextSkeleton} from '@spudly/ui/widgets/feedback/TextSkeleton';

/**
 * ConsentPreferencesPage (#996, DS #1137 migration; inlined #1119): the
 * standalone privacy-choices page — the recorded analytics-consent choice
 * with its accept / decline / withdraw actions, and this page's ONLY host
 * module, in @eciperay/client (#1033); the surface is web-only
 * (`/privacy/consent`, via web's ConsentPreferencesHost). The record and
 * side effects stay with the host: the choice crosses as data, the three
 * intents report the user's action, and the explanatory lines stay
 * overridable by prop. While `loading`, skeleton bones render (#874).
 */
const pageCopy = {
  title: 'Privacy choices',
  description:
    'We use privacy-respecting analytics to understand which features are used and where the app can improve. You can accept or decline at any time, and change your mind whenever you like.',
  hint: 'Withdrawing consent removes your previous choice; you will be asked again the next time a feature needs it.',
  currentChoiceLabel: 'Your current choice: ',
  acceptedLabel: 'Accepted',
  declinedLabel: 'Declined',
  notSetLabel: 'Not set',
  acceptLabel: 'Accept',
  declineLabel: 'Decline',
  withdrawLabel: 'Withdraw',
};

type ConsentPreferencesPageChoice = 'accepted' | 'declined' | null;

export type ConsentPreferencesPageProps = {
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
   * The user's recorded consent choice — accepted, declined, or null when no
   * choice is recorded yet; the page renders the state matching it.
   */
  currentChoice: ConsentPreferencesPageChoice;
  /**
   * Loading state (#874): the section renders its skeleton (see the header's
   * loading note); `currentChoice` does not render in this state.
   */
  loading?: boolean;
  /** Records the user's choice to accept. */
  onAccept: () => void;
  /** Records the user's choice to decline. */
  onDecline: () => void;
  /** Withdraws a previously recorded consent choice. */
  onWithdraw: () => void;
  /**
   * Optional override for the section's explanatory text; absent, the page's
   * default consent wording renders.
   */
  description?: string;
  /**
   * Optional hint text rendered with the choice, explaining what changing it
   * means.
   */
  hint?: string;
};

export const ConsentPreferencesPage: FC<ConsentPreferencesPageProps> = ({
  currentChoice,
  onAccept,
  onDecline,
  onWithdraw,
  description: descriptionProp,
  hint: hintProp,
  footer,
  header,
  loading = false,
}) => {
  const description = descriptionProp ?? pageCopy.description;
  const hint = hintProp ?? pageCopy.hint;
  const choiceLabel =
    currentChoice === 'accepted'
      ? pageCopy.acceptedLabel
      : currentChoice === 'declined'
        ? pageCopy.declinedLabel
        : pageCopy.notSetLabel;
  if (loading) {
    return (
      <BigFooterShell
        footer={footer}
        header={header}
      >
        <ScreenContainer variant="padded">
          <SectionCard
            title={pageCopy.title}
            variant="elevated"
            loading
          >
            <Col gap="xxl">
              <TextSkeleton
                size="md"
                lines={3}
              />
              <ButtonRow>
                <Button
                  variant="primary"
                  disabled
                >
                  {pageCopy.acceptLabel}
                </Button>
                <Button
                  variant="secondary"
                  disabled
                >
                  {pageCopy.declineLabel}
                </Button>
                <Button
                  variant="secondary"
                  disabled
                >
                  {pageCopy.withdrawLabel}
                </Button>
              </ButtonRow>
              <TextSkeleton
                size="sm"
                lines={1}
              />
            </Col>
          </SectionCard>
        </ScreenContainer>
      </BigFooterShell>
    );
  }
  return (
    <BigFooterShell
      footer={footer}
      header={header}
    >
      <ScreenContainer variant="padded">
        <SectionCard
          title={pageCopy.title}
          variant="elevated"
        >
          <Col gap="xxl">
            <Text variant="body">{description}</Text>
            <Text variant="body">
              {pageCopy.currentChoiceLabel}
              {choiceLabel}
            </Text>
            <ButtonRow>
              <Button
                variant="primary"
                onPress={onAccept}
              >
                {pageCopy.acceptLabel}
              </Button>
              <Button
                variant="secondary"
                onPress={onDecline}
              >
                {pageCopy.declineLabel}
              </Button>
              <Button
                variant="secondary"
                onPress={onWithdraw}
              >
                {pageCopy.withdrawLabel}
              </Button>
            </ButtonRow>
            <Text variant="hint">{hint}</Text>
          </Col>
        </SectionCard>
      </ScreenContainer>
    </BigFooterShell>
  );
};
