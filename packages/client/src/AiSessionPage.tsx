/* eslint-disable max-lines -- single cohesive page component (session state, plan preview, and render in one definition); splitting it would scatter one page across files (#902 T4) */
import type {FC} from 'react';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {BoxSkeleton} from '@spudly/ui/widgets/feedback/BoxSkeleton';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {ButtonRow} from '@spudly/ui/widgets/actions/ButtonRow';
import {ChatTranscript} from '@spudly/ui/widgets/content/ChatTranscript';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {FormHeading} from '@spudly/ui/widgets/content/FormHeading';
import {PreviewCard} from '@spudly/ui/widgets/content/PreviewCard';
import {SessionShell} from '@spudly/ui/widgets/layout/SessionShell';
import {TextAreaField} from '@spudly/ui/widgets/form/TextAreaField';
import {TextSkeleton} from '@spudly/ui/widgets/feedback/TextSkeleton';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {RecipePreviewView} from '@spudly/ui/views/eciperay/RecipePreviewView';
import type {RecipePreviewViewProps} from '@spudly/ui/views/eciperay/RecipePreviewView';
import {useLoadingScope} from '@spudly/ui/contexts/LoadingScope';

/**
 * AiSessionPage (#994, DS #1137 migration; inlined #1119): the AI session page,
 * hosted in @eciperay/client (#1033) so web's AiSessionHost and native's
 * AiSessionFlow render this host module instead of importing the page from
 * @spudly/ui. Until #1119 it delegated to the DS-exported page view; @spudly/ui
 * v18 removes the page (DS #1160) and exports its widgets and views from the
 * package root, so this module now carries the full implementation, inlined
 * from the DS v17.2 page source. Behavior is exactly the DS page's.
 */
/**
 * AiSessionPage (#126, B3c): the split view half of `AiSessionFlow` — the host
 * keeps the session state, the five session mutations (start, message, approve,
 * finalize, cancel), and error mapping, and maps its phase type to this page's
 * view-model (phase label, transcript, `canRefine` / `canCancel`, pending
 * flags, error string) plus bare intents back. The recipe preview crosses as
 * data (#684), rendered as RecipePreviewView in the PreviewCard frame; all copy
 * is host-supplied via `config`. While `loading`, only bones render, no
 * controls (#874).
 */
const sessionActionLabels = {
  cancel: 'Cancel',
  refinePlan: 'Refine plan',
  refinePlaceholder: 'Ask for changes to the plan…',
  cancelSession: 'Cancel session',
} as const;

export type AiSessionPageConfig = {
  title: string;
  intro: string;
  promptPlaceholder: string;
  startLabel: string;
  startPendingLabel: string;
  previewTitle: string;
  finalizeLabel: string;
  finalizePendingLabel: string;
};

type AiSessionPageMessage = {role: 'user' | 'assistant'; content: string};

export type AiSessionPageSession = {
  /** The host-resolved phase label ("Planning", "Preview ready", …). */
  phaseLabel: string;
  messages: AiSessionPageMessage[];
  /** The planning stage: show the refine input and actions. */
  canRefine: boolean;
  /** The cancel row shows unless the session is finished. */
  canCancel: boolean;
};

export type AiSessionPageProps = {
  /**
   * The page footer data (#410): one footer object supplied by the host; see
   * BigFooter.
   */
  footer?: BigFooterData;
  /**
   * The page's configuration object, supplied by the host: the fixed session
   * settings the page renders and acts on for its lifetime.
   */
  config: AiSessionPageConfig;
  /**
   * The current AI session's state, or null before a session has started; its
   * phase and messages drive what the page renders.
   */
  session: AiSessionPageSession | null;
  /**
   * The parsed recipe's preview data for the preview stage (#684): rendered by
   * the page as RecipePreviewView.
   */
  preview?: RecipePreviewViewProps;
  /** The controlled value of the initial prompt field, held by the host. */
  prompt: string;
  /** Reports each edit to the prompt field so the host can update `prompt`. */
  onPromptChange: (value: string) => void;
  /** The controlled value of the follow-up field, held by the host. */
  followUp: string;
  /** Reports each edit to the follow-up field so the host can update `followUp`. */
  onFollowUpChange: (value: string) => void;
  /** Any session request in flight. */
  busy: boolean;
  /**
   * Whether the start-session request is in flight; while true, the start
   * action shows its pending state.
   */
  startPending?: boolean;
  /**
   * Whether the plan-approval request is in flight; while true, the approve
   * action shows its pending state.
   */
  approvePending?: boolean;
  /**
   * Whether the finalize request is in flight; while true, the finalize action
   * shows its pending state.
   */
  finalizePending?: boolean;
  /**
   * Loading state (#874): renders the skeleton shape described in the file
   * header; no controls render in this state.
   */
  loading?: boolean;
  /**
   * A host-reported failure message, rendered as the page's error alert; null
   * or absent when there is no error.
   */
  error?: string | null;
  /** Starts a new session with the given prompt text. */
  onStart: (prompt: string) => void;
  /** Sends a follow-up message with the given text to the active session. */
  onSendMessage: (text: string) => void;
  /** Approves the session's proposed plan so the session can proceed. */
  onApprovePlan: () => void;
  /** Finalizes the session, applying its approved result. */
  onFinalize: () => void;
  /** Cancels the active session. */
  onCancel: () => void;
  /**
   * Reports the cancel intent from the empty state, where there is no session
   * to cancel.
   */
  onEmptyCancel: () => void;
};

export const AiSessionPage: FC<AiSessionPageProps> = ({
  config,
  session,
  preview,
  prompt,
  onPromptChange,
  followUp,
  onFollowUpChange,
  busy,
  startPending = false,
  approvePending = false,
  finalizePending = false,
  loading = false,
  error,
  onStart,
  onSendMessage,
  onApprovePlan,
  onFinalize,
  onCancel,
  onEmptyCancel,
  footer,
}) => {
  const showSkeleton = useLoadingScope(loading);
  if (showSkeleton) {
    return (
      <BigFooterShell footer={footer}>
        <SessionShell>
          {/* The start view's at-rest shape as bones (#874):
              the heading's title (2xl) and intro (sm) lines,
              the prompt area as one tall box (the `xl`
              TextAreaField's 192 minimum height), and the
              action row's button box (a default Button's 48
              minimum height) last. */}
          <Col gap="s">
            <TextSkeleton
              size="2xl"
              lines={1}
            />
            <TextSkeleton
              size="sm"
              lines={1}
            />
          </Col>
          <BoxSkeleton height={192} />
          <BoxSkeleton height={48} />
        </SessionShell>
      </BigFooterShell>
    );
  }
  if (!session) {
    return (
      <BigFooterShell footer={footer}>
        <SessionShell>
          <FormHeading subtitle={config.intro}>{config.title}</FormHeading>
          <TextAreaField
            value={prompt}
            onChangeText={onPromptChange}
            placeholder={config.promptPlaceholder}
            size="xl"
            textAlignVertical="top"
          />
          {error ? (
            <Alert
              severity="error"
              message={error}
            />
          ) : null}
          <ButtonRow>
            <Button
              ghost
              onPress={onEmptyCancel}
            >
              {sessionActionLabels.cancel}
            </Button>
            <Button
              variant="primary"
              grow
              disabled={busy || !prompt.trim()}
              onPress={() => {
                onStart(prompt);
              }}
            >
              {startPending ? config.startPendingLabel : config.startLabel}
            </Button>
          </ButtonRow>
        </SessionShell>
      </BigFooterShell>
    );
  }

  return (
    <BigFooterShell footer={footer}>
      <SessionShell scrollable>
        <FormHeading subtitle={session.phaseLabel}>{config.title}</FormHeading>
        <ChatTranscript
          messages={session.messages.map(message => {
            const own = message.role === 'user';
            return {
              own,
              author: own ? 'You' : 'Plan',
              content: message.content,
            };
          })}
        />
        {session.canRefine ? (
          <>
            <TextAreaField
              value={followUp}
              onChangeText={onFollowUpChange}
              placeholder={sessionActionLabels.refinePlaceholder}
              size="lg"
            />
            <ButtonRow>
              <Button
                ghost
                size="sm"
                disabled={busy || !followUp.trim()}
                onPress={() => {
                  onSendMessage(followUp);
                }}
              >
                {sessionActionLabels.refinePlan}
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={busy}
                onPress={onApprovePlan}
              >
                {approvePending ? 'Building preview…' : 'Approve plan'}
              </Button>
            </ButtonRow>
          </>
        ) : null}
        {preview ? (
          <PreviewCard
            title={config.previewTitle}
            actions={
              <Button
                variant="primary"
                disabled={busy}
                onPress={onFinalize}
              >
                {finalizePending
                  ? config.finalizePendingLabel
                  : config.finalizeLabel}
              </Button>
            }
          >
            <RecipePreviewView {...preview} />
          </PreviewCard>
        ) : null}
        {error ? (
          <Alert
            severity="error"
            message={error}
          />
        ) : null}
        {session.canCancel ? (
          <Button
            ghost
            size="sm"
            onPress={onCancel}
            disabled={busy}
            accessibilityLabel="Cancel session"
          >
            {sessionActionLabels.cancelSession}
          </Button>
        ) : null}
      </SessionShell>
    </BigFooterShell>
  );
};
