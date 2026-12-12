import {
  BigFooterShell,
  type BigFooterData,
  type BigFooterShellHeader,
  Button,
  ButtonRow,
  Col,
  ScreenContainer,
  SectionCard,
  Text,
  TextSkeleton,
} from '@spudly/ui';

/**
 * ConsentPreferencesPage (#996, DS #1137 migration; inlined #1119): the
 * standalone privacy-choices page — the recorded analytics-consent choice with
 * its accept / decline / withdraw actions. This is the page's ONLY host module
 * (Stephen, 2026-12-09: one host copy per migrated page) — it lives in
 * @eciperay/client (#1033, the shared package both hosts already depend on),
 * with its fixtures, stories, and test beside it, once. The consent surface is
 * web-only (the route is `/privacy/consent`, rendered by web's
 * ConsentPreferencesHost, which imports this module from @eciperay/client); the
 * native app has no consent route or screen.
 *
 * Until #1119 this module delegated to the DS-exported page view, because
 * @spudly/ui exported pages only and the widgets this page composes lived at
 * internal DS paths. @spudly/ui v18 removes the page (DS #1161) and exports the
 * widgets from the package root (DS #1150 + the #1162/#1164 host-inlining
 * tranche), so this module now carries the full implementation — inlined from
 * the DS v17.2 page source (DS #438 Part 3), composed from the v18 root exports
 * — in this same single host module.
 *
 * The consent record and its side effects stay with the host: the current
 * choice crosses as data and the three intents report the user's action. The
 * explanatory lines stay overridable by prop, because the precise analytics
 * wording is the host's privacy surface (web's host passes its Lingui-catalog
 * wording); the choices here and the profile's FeedbackPreferenceView act on
 * the same host-held record.
 *
 * The remaining copy is host-owned now: it was the voice object's
 * `consentPreferencesPage` slot, which @spudly/ui v18 removes from the Voice
 * type along with the page, so the strings live here with the page they label —
 * the values the host voice carried for the slot, unchanged.
 *
 * Loading (#874, following the #278 pattern): while `loading`, the section card
 * renders in its loading state — description and current-choice lines as bones,
 * and the three actions as inert skeleton buttons — so the host can mount the
 * page before the recorded choice resolves instead of gating on a spinner. No
 * recorded choice renders in this state.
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

export type ConsentPreferencesPageChoice = 'accepted' | 'declined' | null;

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

export function ConsentPreferencesPage({
  currentChoice,
  onAccept,
  onDecline,
  onWithdraw,
  description: descriptionProp,
  hint: hintProp,
  footer,
  header,
  loading = false,
}: ConsentPreferencesPageProps) {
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
                  onPress={() => {
                    /* noop */
                  }}
                >
                  {pageCopy.acceptLabel}
                </Button>
                <Button
                  variant="secondary"
                  onPress={() => {
                    /* noop */
                  }}
                >
                  {pageCopy.declineLabel}
                </Button>
                <Button
                  variant="secondary"
                  onPress={() => {
                    /* noop */
                  }}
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
}
