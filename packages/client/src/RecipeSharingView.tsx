import type {FC} from 'react';
import {useLoadingScope} from '@spudly/ui/contexts/LoadingScope';
import {ButtonRow} from '@spudly/ui/widgets/actions/ButtonRow';
import {CheckboxSkeletonRow} from '@spudly/ui/widgets/feedback/CheckboxSkeletonRow';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {RadioSkeletonRow} from '@spudly/ui/widgets/feedback/RadioSkeletonRow';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Card} from '@spudly/ui/widgets/layout/Card';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextLink} from '@spudly/ui/widgets/actions/TextLink';
import {TextSkeleton} from '@spudly/ui/widgets/feedback/TextSkeleton';
import {CheckboxField} from '@spudly/ui/widgets/form/CheckboxField';
import {RadioOptionGroup, type RadioOption} from '@spudly/ui/widgets/form/RadioOptionGroup';
import {useVoice} from '@spudly/ui/voice/Voice';
/* eslint-disable max-lines -- single cohesive view component (props, styles, render in one definition); splitting it would scatter one component across files (#902 T4) */

/**
 * One span of the publishing-consent description (#689): plain text, or a link
 * whose label and href are host-supplied data (the SignUpForm legalNotice span
 * precedent, #686). The consent text is never re-authored by the DS — spans
 * cross verbatim, so a consent line can keep its Privacy Policy link as data
 * instead of losing it to a plain string.
 */
export type RecipeSharingConsentSpan =
  {type: 'text'; text: string} | {type: 'link'; label: string; href: string};

export type RecipeSharingViewProps = {
  /**
   * Section heading. Defaults to the voice object's recipeSharingView title
   * (#539).
   */
  title?: string;
  /** The visibility options (value / label / description are caller data). */
  options: RadioOption[];
  /** The selected visibility (the host's pending selection). */
  value: string;
  /**
   * Called with the newly selected visibility value when the user picks a
   * different option; the host holds it as its pending selection.
   */
  onValueChange: (value: string) => void;
  /** A visibility mutation is in flight: the controls disable. */
  pending?: boolean;
  /**
   * Warning shown while the public option is selected (the
   * public-discoverability notice); the host supplies the copy and passes null
   * when the selection is not public.
   */
  publicWarning?: string | null;
  /**
   * Publishing consent: the checkbox renders when `onConsentCheckedChange` is
   * provided. Its description is copy data (#689): the host supplies the
   * consent copy as a plain string, or as an ordered run of text/link spans
   * when the copy carries a link (e.g. the Privacy Policy), and the view
   * renders it itself as the checkbox's description — no rendered UI crosses
   * the boundary. Defaults to the voice object's recipeSharingView consentLabel
   * (#539).
   */
  consentLabel?: string;
  /**
   * The publishing-consent copy under the consent checkbox: a plain string, or
   * an ordered run of text/link spans when the copy carries a link (e.g. the
   * Privacy Policy).
   */
  consentDescription?: string | RecipeSharingConsentSpan[];
  /** Whether the publishing-consent checkbox is currently checked (controlled). */
  consentChecked?: boolean;
  /**
   * Called with the next checked state when the consent checkbox is toggled;
   * providing it is what makes the consent checkbox render.
   */
  onConsentCheckedChange?: (checked: boolean) => void;
  /** Saving requires consent: Save disables until it is checked. */
  consentRequired?: boolean;
  /**
   * Called when Save is pressed; the host persists the selected visibility (and
   * consent state).
   */
  onSave?: () => void;
  /** Defaults to the voice object's recipeSharingView saveLabel (#539). */
  saveLabel?: string;
  /** Defaults to the voice object's recipeSharingView savePendingLabel (#539). */
  savePendingLabel?: string;
  /**
   * The token share-link block; renders when `onRotateShareLink` is provided.
   * Defaults to the voice object's recipeSharingView shareLinkLabel (#539).
   */
  shareLinkLabel?: string;
  /**
   * The current token share-link URL to display and copy; null/absent when no
   * share link exists yet.
   */
  shareLinkUrl?: string | null;
  /**
   * Called when the share-link action is pressed; the host generates or rotates
   * the token. Providing it is what makes the share-link block render.
   */
  onRotateShareLink?: () => void;
  /**
   * The host composes the label (a generate or rotate wording). Defaults to the
   * voice object's recipeSharingView rotateShareLinkLabel (#539).
   */
  rotateShareLinkLabel?: string;
  /**
   * A share-link generate/rotate request is in flight: the share-link action
   * disables while it runs.
   */
  shareLinkPending?: boolean;
  /**
   * Called when the share link's Copy action is pressed; the host copies
   * `shareLinkUrl` to the clipboard.
   */
  onCopyShareLink?: () => void;
  /** Defaults to the voice object's recipeSharingView copyShareLinkLabel (#539). */
  copyShareLinkLabel?: string;
  /**
   * The public permalink block; renders when a URL and copy intent exist.
   * Defaults to the voice object's recipeSharingView permalinkLabel (#539).
   */
  permalinkLabel?: string;
  /**
   * The recipe's public permalink URL to display and copy; null/absent hides
   * the permalink block.
   */
  permalinkUrl?: string | null;
  /**
   * Called when the permalink's Copy action is pressed; the host copies
   * `permalinkUrl` to the clipboard.
   */
  onCopyPermalink?: () => void;
  /** Defaults to the voice object's recipeSharingView copyPermalinkLabel (#539). */
  copyPermalinkLabel?: string;
  /**
   * Loading state (#278): the Card carries the loading scope and the view
   * renders a mirror of its layout — the title as a text skeleton at its own
   * (xl) size, one radio-row skeleton per option (a circle bone centered in the
   * radio item's 44px touch-target slot, with label and description bones at
   * sm), the warning and consent rows as bones in their slots when they would
   * render, and the Save, share-link, and permalink Buttons kept inside the
   * Card's loading scope so they render as inert skeletons when their blocks
   */

/*
   * would render — their hint and URL lines as text bones. No real URLs,
   * values, or selections show. An enclosing composite's LoadingScope can also
   * put the view into this state without prop-drilling.
   */
  loading?: boolean;
};

/**
 * RecipeSharingView (#438 Part 3): the recipe sharing / visibility card as a
 * view — the visibility radio group, the public-discoverability warning, the
 * publishing-consent checkbox, the Save action, the token share-link row, and
 * the public permalink row, composed from the shared widgets and views so hosts
 * no longer import Card / Button / TextLink / Text to build the panel
 * themselves (the eciperay audit's coverage disposition for those specifiers).
 *
 */

/*
 * Every mutation and all URL building stay with the caller: the view receives
 * the selection, the consent flag, and the composed URLs as data, and reports
 * intents. Save disables while a mutation is pending or while required consent
 * is unchecked — the consent gate is presentation of the props the view already
 * holds; the consent state machine itself (grants, withdrawals, forced
 * re-consent) is the host's.
 */
export const RecipeSharingView: FC<RecipeSharingViewProps> = ({
  title: titleProp,
  options,
  value,
  onValueChange,
  pending = false,
  publicWarning,
  consentLabel: consentLabelProp,
  consentDescription,
  consentChecked = false,
  onConsentCheckedChange,
  consentRequired = false,
  onSave,
  saveLabel: saveLabelProp,
  savePendingLabel: savePendingLabelProp,
  shareLinkLabel: shareLinkLabelProp,
  shareLinkUrl,
  onRotateShareLink,
  rotateShareLinkLabel: rotateShareLinkLabelProp,
  shareLinkPending = false,
  onCopyShareLink,
  copyShareLinkLabel: copyShareLinkLabelProp,
  permalinkLabel: permalinkLabelProp,
  permalinkUrl,
  onCopyPermalink,
  copyPermalinkLabel: copyPermalinkLabelProp,
  loading = false,
}) => {
  const voice = useVoice();
  const title = titleProp ?? voice.recipeSharingView.title;
  const consentLabel = consentLabelProp ?? voice.recipeSharingView.consentLabel;
  const saveLabel = saveLabelProp ?? voice.recipeSharingView.saveLabel;
  const savePendingLabel =
    savePendingLabelProp ?? voice.recipeSharingView.savePendingLabel;
  const shareLinkLabel =
    shareLinkLabelProp ?? voice.recipeSharingView.shareLinkLabel;
  const rotateShareLinkLabel =
    rotateShareLinkLabelProp ?? voice.recipeSharingView.rotateShareLinkLabel;
  const copyShareLinkLabel =
    copyShareLinkLabelProp ?? voice.recipeSharingView.copyShareLinkLabel;
  const permalinkLabel =
    permalinkLabelProp ?? voice.recipeSharingView.permalinkLabel;
  const copyPermalinkLabel =
    copyPermalinkLabelProp ?? voice.recipeSharingView.copyPermalinkLabel;
  const showSkeleton = useLoadingScope(loading);
  const consentDescriptionNode = Array.isArray(consentDescription)
                  ? consentDescription.map((span, index) =>
                      span.type === 'link' ? (
                        <TextLink
                          key={index}
                          href={span.href}
                        >
                          {span.label}
                        </TextLink>
                      ) : (
                        span.text
                      ),
                    )
                  : consentDescription
  ;

  return (
    <Card
      variant="bordered"
      loading={showSkeleton}
    >
      <Col gap="m">
        {showSkeleton ? (
          <TextSkeleton
            size="xl"
            lines={1}
          />
        ) : (
          <Text variant="subheading">{title}</Text>
        )}
        {showSkeleton ? (
          // The radio rows' mirror (#278): RadioOptionGroup's
          // own stack (gap spacing 1) of rows (gap spacing 2,
          // centered) — the item's 44px touch-target slot
          // centering a circle bone, the label bone at md
          // centered in the option Label's own line box
          // (SIZABLE_TEXT_LINE_BOX, 27 — a plain md line box
          // left each row short and the drift accumulated
          // down the group, Stephen on #579), and a
          // description bone at sm when the option carries
          // one. No real labels or selection show.
          <Col gap="xs">
            {options.map(option => (
              <RadioSkeletonRow
                key={option.value}
                description={!!option.description}
              />
            ))}
          </Col>
        ) : (
          <RadioOptionGroup
            options={options}
            value={value}
            onValueChange={onValueChange}
            disabled={pending}
          />
        )}
        {publicWarning ? (
          showSkeleton ? (
            <TextSkeleton
              size="sm"
              lines={1}
            />
          ) : (
            <Text variant="hint">{publicWarning}</Text>
          )
        ) : null}
        {onConsentCheckedChange ? (
          showSkeleton ? (
            // The consent field's mirror (#278): CheckboxField's
            // own row (gap spacing 3, 44px minimum) — the 24px
            // visual box bone centered in its 44px touch-target
            // slot, the label bone at md centered in the field
            // Label's own line box (SIZABLE_TEXT_LINE_BOX, 27),
            // and a description bone at sm when a description
            // would render.
            <CheckboxSkeletonRow description={!!consentDescription} />
          ) : (
            <CheckboxField
              label={consentLabel}
              description={consentDescriptionNode}
              checked={consentChecked}
              onCheckedChange={onConsentCheckedChange}
              disabled={pending}
            />
          )
        ) : null}
        {onSave ? (
          <ButtonRow>
            <Button
              variant="primary"
              disabled={pending || (consentRequired && !consentChecked)}
              onPress={onSave}
            >
              {pending ? savePendingLabel : saveLabel}
            </Button>
          </ButtonRow>
        ) : null}
        {onRotateShareLink ? (
          <Col gap="s">
            {showSkeleton ? (
              <TextSkeleton
                size="sm"
                lines={1}
              />
            ) : (
              <Text variant="hint">{shareLinkLabel}</Text>
            )}
            <Row
              middle
              wrap
              gap="s"
            >
              <Button
                variant="secondary"
                size="sm"
                disabled={shareLinkPending}
                onPress={onRotateShareLink}
              >
                {rotateShareLinkLabel}
              </Button>
              {shareLinkUrl && onCopyShareLink ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onPress={onCopyShareLink}
                >
                  {copyShareLinkLabel}
                </Button>
              ) : null}
            </Row>
          </Col>
        ) : null}
        {permalinkUrl && onCopyPermalink ? (
          <Col gap="s">
            {showSkeleton ? (
              <TextSkeleton
                size="sm"
                lines={1}
              />
            ) : (
              <Text variant="hint">{permalinkLabel}</Text>
            )}
            <Row
              middle
              wrap
              gap="s"
            >
              {showSkeleton ? (
                <Col
                  grow
                  shrink
                >
                  <TextSkeleton
                    size="md"
                    lines={1}
                  />
                </Col>
              ) : (
                <Text variant="muted">{permalinkUrl}</Text>
              )}
              <Button
                ghost
                size="sm"
                onPress={onCopyPermalink}
              >
                {copyPermalinkLabel}
              </Button>
            </Row>
          </Col>
        ) : null}
      </Col>
    </Card>
  );
};
