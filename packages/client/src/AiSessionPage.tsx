/* eslint-disable max-lines -- single cohesive page component (session state, plan preview, and render in one definition); splitting it would scatter one page across files (#902 T4) */
import {
  Alert,
  BigFooterShell,
  type BigFooterData,
  BoxSkeleton,
  Button,
  ButtonRow,
  ChatTranscript,
  Col,
  FormHeading,
  PreviewCard,
  RecipePreviewView,
  type RecipePreviewViewProps,
  SessionShell,
  TextAreaField,
  TextSkeleton,
  useLoadingScope,
} from '@spudly/ui';

/**
 * AiSessionPage (#994, DS #1137 migration; inlined #1119): the AI session page,
 * hosted in @eciperay/client (#1033, the shared package both hosts already
 * depend on) so web's AiSessionHost and native's AiSessionFlow render this host
 * module — imported from @eciperay/client — instead of importing the page from
 * @spudly/ui directly.
 *
 * Until #1119 this module delegated to the DS-exported page view, because
 * @spudly/ui exported pages only and the widgets/views this page composes lived
 * at internal DS paths. @spudly/ui v18 removes the page (DS #1160) and exports
 * the widgets and views from the package root (DS #1150 + the #1162/#1164
 * host-inlining tranche), so this module now carries the full implementation —
 * inlined from the DS v17.2 page source, composed from the v18 root exports —
 * in this same single host module. Behavior is exactly the DS page's.
 */
/**
 * AiSessionPage (#126, B3c): the AI session view — the split view half of
 * Eciperay's `AiSessionFlow` (the B2 audit's mixed disposition: "view layer →
 * DS; session state machine, mutations, and error mapping stay app-side as the
 * host").
 *
 * The split (proposals on #126, shipped as the batch's interim): the host keeps
 * the session state and the five session mutations (start, message, approve,
 * finalize, cancel) and maps the app's phase type to display state — what
 * crosses is a session view-model (the host-resolved phase label, the
 * transcript, and the stage booleans `canRefine` / `canCancel`), the pending
 * flags, the host's error string, and bare intents back (`onStart(text)`,
 * `onSendMessage(text)`, `onApprovePlan`, `onFinalize`, `onCancel`,
 * `onEmptyCancel`). There is no streaming in the app today — the session API is
 * request/response — so no token-stream contract is needed; a future streaming
 * API would extend the view-model, not this page's shape.
 *
 * The recipe preview crosses as data (#684): the host parses the proposed
 * recipe and supplies its preview content, and this page renders the shared
 * RecipePreviewView inside the card it frames (see ImportReviewPage, the same
 * pattern).
 *
 * The config strings are app content: both AI flows (generate and tweak) render
 * this page with their own titles, labels, and copy, passed in via `config` —
 * no app phase type or flow identity enters the DS. The prompt and follow-up
 * texts are controlled (the host reads them at submit); the transcript and
 * stage rendering mirrors the app view, including the planning stage's refine
 * row and the preview stage's card.
 *
 * The secondary actions (the start view's Cancel, the planning stage's Refine
 * plan) are ghost buttons (#184): Button has no "outlined" variant, so the old
 * `variant="outlined"` fell back to the primary fill and the gray label clashed
 * with it — dark text on the terracotta fill was hard to read next to the real
 * primary button. Ghost's label color is Button's dark-aware $link role,
 * readable on the page background.
 *
 * De-styled for #119: the shared pieces are the library's — SessionShell owns
 * the two states' frames (the recessed background, content padding, and the
 * section rhythm) and the running state's scrolling; FormHeading owns the title
 * block; the prompt and follow-up fields take TextAreaField's `xl` / `lg`
 * height steps instead of a raw minHeight; the start action grows through
 * Button's `grow` prop. The preview stage's frame is the library's PreviewCard
 * — the bordered surface card extracted in #331 from this page's and
 * ImportReviewPage's identical hand-styled frames — titled by the config's
 * preview title, with the finalize action as its actions row. The pieces only
 * this page needs — the transcript bubbles and the cancel control — are
 * composed inline below from library primitives rather than added as new
 * library components: the bubbles are the ChatTranscript widget (#119 tranche
 * 1), and the cancel control is a ghost Button (#464, retiring TextAction): a
 * real button's keyboard and disabled semantics — disabled while a request is
 * in flight, which dims it and refuses activation, held-key repeats included —
 * replacing the hand-built pressable stack this page used to carry, including
 * its own keyboard handler.
 *
 * Loading (#874, following the #278 pattern): while `loading`, the page renders
 * bones in the start view's at-rest shape — the heading's title and intro
 * lines, the prompt area as one tall box (its `xl` TextAreaField), and the
 * action row's button box — and no controls render, so a host can mount the
 * page before the session it will start resolves instead of gating the screen
 * on a spinner.
 */

const sessionActionLabels = {
  cancel: 'Cancel',
  refinePlan: 'Refine plan',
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

export function AiSessionPage({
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
}: AiSessionPageProps) {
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
              placeholder="Ask for changes to the plan…"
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
}
