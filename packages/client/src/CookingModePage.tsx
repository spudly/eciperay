/* eslint-disable max-lines -- single cohesive page component (step state, section derivation, and render in one definition); splitting it would scatter one page across files (#902 T4) */
import type {FC} from 'react';
import type {GestureResponderEvent} from 'react-native';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {FullScreenShell} from '@spudly/ui/widgets/layout/FullScreenShell';
import {PrevNextNav} from '@spudly/ui/widgets/actions/PrevNextNav';
import {RatingForm} from '@spudly/ui/widgets/form/RatingForm';
import {StepDots} from '@spudly/ui/widgets/data/StepDots';
import {StepOverlay} from '@spudly/ui/widgets/overlays/StepOverlay';
import {TextSkeleton} from '@spudly/ui/widgets/feedback/TextSkeleton';
import {LoadingScope} from '@spudly/ui/contexts/LoadingScope';
import {ScaledIngredientsView} from '@spudly/ui/views/eciperay/ScaledIngredientsView';
import {SwipeShellView} from '@spudly/ui/views/shared/SwipeShellView';

/**
 * CookingModePage (#997, DS #1137 migration; inlined #1119): the
 * single-recipe cooking mode page and its ONLY host module (Stephen,
 * 2026-12-09: one host copy per migrated page) — it lives in
 * @eciperay/client (#1033) with its fixtures, stories, and test beside
 * it; both hosts render this module. Until #1119 it delegated to the
 * DS-exported page view; @spudly/ui v18 removes the page (DS #1163) and
 * exports the widgets/views from the package root (DS #1150), so the
 * implementation is inlined here from the DS v17.2 page source.
 */
/**
 * CookingModePage (#438 Part 3): controlled step progression — steps cross
 * as view-models, `stepIndex` as a prop, prev/next/done as bare callbacks;
 * the host keeps the index and its clamping, plus the swipe interpretation
 * and scaling computations (gestures and business logic stay app-side).
 * Heading rows, per-step panels, swipe, loading, and the cook-log form are
 * contracted on the props below (#1081, #919, #982, #874, #871); the step
 * label counts step rows only, so headings never consume a number.
 */

export type CookingModePageStep = {
  /**
   * The step's number within the recipe (1-based). For a heading row this is
   * its slot in the raw list — it is never displayed and never counted
   * (#1081).
   */
  stepNumber: number;
  body: string;
  /**
   * Row kind (#1081, eciperay #896 tranche 2): "step" (default when absent) or
   * "heading" — a section heading row whose text rides in `body`. A heading is
   * NEVER a stoppable step: it does not count in step progress, and `stepIndex`
   * never points at one (it indexes step rows only). Its heading becomes the
   * section banner shown on every following step until the next heading.
   */
  kind?: 'step' | 'heading';
  /**
   * A step's optional title (#1081 — HowToStep.name): rendered as the step
   * title above its body.
   */
  title?: string | null;
  /**
   * Explicit section heading for this step (#1081): an alternative to carrying
   * heading rows in `steps` — when present it wins over the section derived
   * from heading rows. Rendered as the section banner on this step.
   */
  sectionTitle?: string | null;
  /**
   * This step's own scaled-ingredients panel (#919): when the field is present
   * on the active step it wins over the page-level `ingredients` panel — pass a
   * panel to show only the ingredients this step uses, or an explicit null to
   * hide the panel for this step. When the field is absent, the page-level
   * panel renders, so a recipe with no per-step panels renders exactly the
   * full-list panel on every step, as before.
   */
  ingredients?: CookingModePageIngredients | null;
};

export type CookingModePageIngredients = {
  /** The panel heading, pre-composed ("Ingredients · 4 servings (scaled ×2)"). */
  heading: string;
  /** The scaled ingredient lines, pre-formatted. */
  lines: string[];
};

/** The cook-log form's submit view-model (#871, the #687 shape). */
export type CookingModePageCookLogFormValues = {
  rating: 1 | 2 | 3 | 4 | 5 | null;
  notes: string | null;
};

export type CookingModePageCookLogForm = {
  onSubmit: (values: CookingModePageCookLogFormValues) => void;
  onSkip: () => void;
  isPending: boolean;
  /** Defaults to the voice object's ratingForm title (#539). */
  title?: string;
  /** Defaults to the voice object's ratingForm notesPlaceholder (#539). */
  notesPlaceholder?: string;
  /** Defaults to the voice object's ratingForm secondaryLabel (#539). */
  secondaryLabel?: string;
};

export type CookingModePageProps = {
  /** The title of the recipe being cooked, rendered as the page's heading. */
  recipeTitle: string;
  /**
   * The recipe's steps, in cooking order; the page renders one step at a time
   * from this list.
   */
  steps: CookingModePageStep[];
  /**
   * The index into `steps` of the step currently shown; the host moves it
   * through `onPrev` and `onNext`.
   */
  stepIndex: number;
  /**
   * Loading state (#874): the page renders its skeleton (see the header's
   * loading note) and no step content; `steps` may be empty in this state.
   */
  loading?: boolean;
  /**
   * The page-level scaled-ingredients panel; omit (or pass null) to hide it. A
   * step's own `ingredients` field, when present, overrides this panel for that
   * step (#919).
   */
  ingredients?: CookingModePageIngredients | null;
  /**
   * The cook-log form as data (#871): when present, the page renders the DS
   * RatingForm (dark variant) itself in place of the step view. The form's
   * rating/notes state stays inside the form; only the submit view-model, the
   * skip intent, and the pending flag cross the boundary — the mutation itself
   * stays app-side. Omit (or pass null) for the normal step view.
   */
  cookLogForm?: CookingModePageCookLogForm | null;
  /**
   * Swipe navigation (#982): the host's responder handlers, forwarded to the
   * page's SwipeShellView — the flex-fill shell that fills the full-screen
   * frame and claims the responder while either handler is supplied. The host
   * keeps the swipe interpretation (start position, threshold, next/prev) in
   * its own navigation logic; the page owns only the frame and the forwarding,
   * so the host's own swipe shell (and its inline flex style) is gone. Omit
   * both for button-only navigation: the shell then claims no responder.
   */
  onResponderGrant?: (event: GestureResponderEvent) => void;
  /**
   * The host's swipe responder-release handler, forwarded to the page's swipe
   * shell (see `onResponderGrant`).
   */
  onResponderRelease?: (event: GestureResponderEvent) => void;
  /** Moves cooking mode back to the previous step. */
  onPrev: () => void;
  /** Moves cooking mode forward to the next step. */
  onNext: () => void;
  /** Reports that the user finished the last step, leaving cooking mode. */
  onDone: () => void;
};

/**
 * StepNavControls (DS #587 phase 3 tranche 5, inlined #1119): the
 * step-navigation children both cooking-mode pages render inside their
 * StepOverlay — the progress dots over the prev/next bar. The DS kept this
 * composition internal to its pages layer and v18 does not export it, so the
 * host copy lives here, composed from the exported PrevNextNav and StepDots
 * widgets.
 */
type StepNavControlsProps = {
  /** The total number of steps; the progress dots render one per step. */
  count: number;
  /**
   * The index of the current step; its dot renders active, and the first-step /
   * last-step disabling derives from it.
   */
  activeIndex: number;
  /** Moves to the previous step; the control is disabled on the first step. */
  onPrev: () => void;
  /** Moves to the next step; the control is disabled on the last step. */
  onNext: () => void;
};

const StepNavControls: FC<StepNavControlsProps> = props => {
  return (
    <>
      <StepDots
        count={props.count}
        activeIndex={props.activeIndex}
      />
      <PrevNextNav
        {...(props.activeIndex === 0 ? {} : {onBack: props.onPrev})}
        onNext={props.onNext}
        backLabel="← Back"
        nextLabel="Next →"
        nextDisabled={props.activeIndex >= props.count - 1}
      />
    </>
  );
};

export const CookingModePage: FC<CookingModePageProps> = props => {
  const {
    recipeTitle,
    steps,
    stepIndex,
    ingredients,
    cookLogForm,
    onResponderGrant,
    onResponderRelease,
    onPrev,
    onNext,
    onDone,
    loading = false,
  } = props;
  if (loading) {
    return (
      <FullScreenShell>
        <SwipeShellView
          onResponderGrant={onResponderGrant}
          onResponderRelease={onResponderRelease}
        >
          <LoadingScope active>
            <Col
              gap="l"
              p="l"
            >
              <TextSkeleton
                size="2xl"
                lines={1}
              />
              <TextSkeleton
                size="sm"
                lines={1}
              />
              <TextSkeleton
                size="md"
                lines={4}
              />
            </Col>
          </LoadingScope>
        </SwipeShellView>
      </FullScreenShell>
    );
  }

  // The cook-log form branch resolves before the step guard
  // (#871): the hosts open the form from Done on any step, so
  // its presence replaces the step view independent of the
  // current step state. The form renders through StepOverlay's
  // panel mode — the overlay's dark shell, scroll column, and
  // focus containment, with no step content and no Done pill
  // (the form's Skip/Save are its exits).
  if (cookLogForm) {
    return (
      <FullScreenShell>
        <SwipeShellView
          onResponderGrant={onResponderGrant}
          onResponderRelease={onResponderRelease}
        >
          <StepOverlay
            title={recipeTitle}
            panel={
              <RatingForm
                variant="dark"
                onSubmit={cookLogForm.onSubmit}
                onSkip={cookLogForm.onSkip}
                isPending={cookLogForm.isPending}
                title={cookLogForm.title}
                notesPlaceholder={cookLogForm.notesPlaceholder}
                secondaryLabel={cookLogForm.secondaryLabel}
              />
            }
          />
        </SwipeShellView>
      </FullScreenShell>
    );
  }

  // Sectioned steps (#1081): heading rows are not stoppable
  // steps. `stepIndex` indexes STEP rows only, step progress
  // counts step rows only, and each step's section is the
  // last heading row before it (or its explicit
  // `sectionTitle`, which wins) — shown as a banner on ALL
  // steps of the section (Stephen's answer on eciperay #896,
  // 2026-12-06), not just the section's first step.
  const stepEntries: {
    step: CookingModePageStep;
    sectionTitle: string | null;
  }[] = [];
  let currentSection: string | null = null;
  for (const entry of steps) {
    if (entry.kind === 'heading') {
      currentSection = entry.body;
    } else {
      stepEntries.push({
        step: entry,
        sectionTitle: entry.sectionTitle ?? currentSection,
      });
    }
  }
  const currentEntry = stepIndex >= 0 ? stepEntries.at(stepIndex) : undefined;
  if (currentEntry === undefined) {
    return null;
  }
  const current = currentEntry.step;

  // Per-step ingredients (#919): the active step's own
  // panel wins when the field is present — an explicit
  // null hides the panel for that step — and the
  // page-level panel is the fallback when it is absent.
  const activeIngredients =
    current.ingredients === undefined ? ingredients : current.ingredients;

  return (
    <FullScreenShell>
      <SwipeShellView
        onResponderGrant={onResponderGrant}
        onResponderRelease={onResponderRelease}
      >
        <StepOverlay
          title={recipeTitle}
          stepLabel={`Step ${stepIndex + 1} of ${stepEntries.length}`}
          body={current.body}
          sectionLabel={currentEntry.sectionTitle}
          stepTitle={current.title ?? null}
          onDone={onDone}
          accessory={
            activeIngredients ? (
              <ScaledIngredientsView
                heading={activeIngredients.heading}
                lines={activeIngredients.lines}
              />
            ) : undefined
          }
        >
          <StepNavControls
            count={stepEntries.length}
            activeIndex={stepIndex}
            onPrev={onPrev}
            onNext={onNext}
          />
        </StepOverlay>
      </SwipeShellView>
    </FullScreenShell>
  );
};
