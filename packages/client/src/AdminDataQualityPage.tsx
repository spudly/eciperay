/* eslint-disable max-lines -- single cohesive page component (queue list, filter/grouping, provenance editor, and action state in one definition); splitting it would scatter one page across files (#902 T4) */
import {useEffect, useState} from 'react';
import {
  AdminSectionNav,
  type AdminSectionNavData,
  Badge,
  BigFooterShell,
  type BigFooterData,
  BoxSkeleton,
  Button,
  Card,
  Col,
  EmptyState,
  LoadingScope,
  Row,
  ScreenContainer,
  SelectField,
  Text,
  TextField,
  TextLink,
  Thumbnail,
  Toast,
} from '@spudly/ui';

/**
 * AdminDataQualityPage (#993, DS #1137 migration; inlined #1119): the admin
 * data-quality queue, hosted in @eciperay/client (#1033, the shared package
 * both hosts already depend on) so web's AdminDataQualityHost renders this host
 * module — imported from @eciperay/client — instead of importing the page from
 * @spudly/ui directly.
 *
 * Until #1119 this module delegated to the DS-exported page view, because
 * @spudly/ui exported pages only and the widgets/views this page composes lived
 * at internal DS paths. @spudly/ui v18 removes the page (DS #1159) and exports
 * the widgets and views from the package root (DS #1150 + the #1162/#1164
 * host-inlining tranche), so this module now carries the full implementation —
 * inlined from the DS v17.2 page source, composed from the v18 root exports —
 * in this same single host module. The full published-surface types are defined
 * here, including the per-row pending/toast seeding props
 * (initialPendingOperation / initialToastOperation) the stories' static
 * captures use. Behavior is exactly the DS page's.
 */
/**
 * AdminDataQualityPage (#1001, companion to eciperay #831): the admin
 * data-quality queue — recipes across ALL users that have warnings or missing
 * data, with the mechanical fixes in-page and editor deep links for editorial
 * warnings. The eciperay host wires the aggregate endpoint's rows and the five
 * action endpoints to this composition; the DS owns the rendering, following
 * the TagsPage (#374) pattern:
 *
 * - While an operation runs for a row (#1118, revising #1112), exactly that
 *   operation's button disables and shows a `Spinner` in its icon slot, to the
 *   left of its unchanged label; other buttons are unaffected. A successful
 *   operation restores the button and renders an in-page `Toast` naming it,
 *   because its effect is not always obvious from the row — and a resolved row
 *   drops out only when the host's data says so: the page holds no local state
 *   that keeps a resolved warning or row on screen.
 * - Mutating handlers report failure by returning `false` (synchronously or from
 *   a promise) or by rejecting; any other result is success. A failure renders
 *   an in-page `Toast` naming the failed operation, exactly like the success
 *   toast — there is no page-level error alert and no error-string prop; the
 *   copy is the page's own. On failure the row's warnings stay and its data is
 *   unchanged.
 * - While `loading`, the list renders exactly 3 skeleton rows and no real
 *   content; the title and filter stay rendered.
 * - An empty queue renders the DS EmptyState; a filter that matches nothing
 *   renders it with the filter's own copy.
 *
 * Filter/group: the filter control selects one issue kind (or all); with "all"
 * selected the rows are GROUPED under one section heading per issue kind they
 * carry (a row with two issues appears under both headings), and with a kind
 * selected only that kind's section renders.
 *
 * Action eligibility is derived from the row data, the way the host's endpoints
 * enforce it (eciperay #831, Stephen's 2026-12-03 answers):
 *
 * - Generate image is offered only on a `no-image` row and Run linking only on a
 *   `never-linked` row — the mechanical fix for the issue the row actually
 *   has.
 * - Reword is offered only on PRIVATE recipes.
 * - Make public is offered only on non-public recipes, and is DISABLED while
 *   provenance is null, with a "Set provenance first" note on the row:
 *   provenance is required before a recipe can be made public, and an explicit
 *   `unknown` source satisfies the requirement.
 *
 * Provenance editor: the row's Set/Edit provenance action opens an inline
 * editor — a source select carrying every provenance source (including
 * `unknown` and `import_cookbook_photo`) and a detail field whose meaning
 * follows the source: `import_url` requires a valid http(s) URL detail (Save
 * stays disabled and an error line shows until the detail parses as one),
 * `import_cookbook_photo` and `other` take free-text detail, and the remaining
 * sources carry no detail (saved as null).
 *
 * Editorial warnings (unmentioned-ingredient, missing-ingredient,
 * collective-mention) render as deep links into the recipe editor when the host
 * supplies the warning's `editorHref`; without one the warning renders as plain
 * text — the page never invents a destination.
 *
 * Row headers (#1127): the title, owner email, and provenance lines each
 * truncate to one line with an ellipsis, and the header text column can shrink
 * (min-width 0) — a long imported-URL provenance must never overflow the card
 * or push the title below the thumbnail.
 *
 * Admin section navigation (#1018): when the host supplies `adminNav`, the page
 * renders the shared AdminSectionNav under its title — the admin sections
 * (Tags, Data Quality) as real links with this page's section marked current,
 * so the admin pages are reachable from each other. The host supplies the
 * destinations; the DS owns the composition.
 */

/**
 * What a mutating handler may return (#374 pattern, as on TagsPage): `false`
 * reports failure, as does a rejection; every other result is success.
 * `unknown` on purpose, so handlers returning an action result stay
 * assignable.
 */
export type AdminDataQualityOperationResult = unknown;

type AdminDataQualityIssueKind =
  | 'no-image'
  | 'no-provenance'
  | 'never-linked'
  | 'unmentioned-ingredient'
  | 'missing-ingredient'
  | 'collective-mention'
  | 'needs-reword';

/**
 * Every provenance source the host's model carries (eciperay #609 + the #831
 * `unknown`).
 */
export type AdminDataQualityProvenanceSource =
  | 'original'
  | 'ai_generated'
  | 'import_url'
  | 'import_cookbook_photo'
  | 'import_text'
  | 'import_bulk'
  | 'shared_clone'
  | 'other'
  | 'unknown';

export type AdminDataQualityProvenance = {
  source: AdminDataQualityProvenanceSource;
  /**
   * Source URL for import_url, cookbook identification for
   * import_cookbook_photo, free text for other; null otherwise.
   */
  detail: string | null;
};

/**
 * One editorial warning on a queued recipe, mirroring the host's warnings
 * engine. `editorHref` is the host-supplied deep link into the recipe editor
 * for this warning; omit it and the warning renders as plain text.
 */
export type AdminDataQualityWarning =
  | {
      kind: 'unmentioned-ingredient';
      ingredientName: string;
      editorHref?: string;
    }
  | {
      kind: 'missing-ingredient';
      ingredientName: string;
      stepNumber: number;
      editorHref?: string;
    }
  | {
      kind: 'collective-mention';
      term: string;
      stepNumber: number;
      editorHref?: string;
    };

export type AdminDataQualityRow = {
  recipeId: string;
  versionId: string;
  title: string;
  ownerEmail: string;
  visibility: 'private' | 'unlisted' | 'public';
  imageUrl: string | null;
  provenance: AdminDataQualityProvenance | null;
  warnings: AdminDataQualityWarning[];
  issues: AdminDataQualityIssueKind[];
};

/**
 * One proposed source entry for an ingredient whose stored nutrition
 * is an unconfirmed AI estimate (#1051), mirroring the host's
 * AdminDataQualityNutritionCandidate: per-100g values included so the
 * confirmation is an informed choice.
 */
export type AdminDataQualityNutritionCandidate = {
  candidateId: string;
  provenance: 'usda_fdc' | 'open_food_facts';
  sourceRef: string;
  sourceDataset: 'foundation' | 'sr_legacy' | 'branded' | null;
  sourceBrand: string | null;
  matchedName: string;
  score: number;
  caloriesKcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fiberG: number | null;
  fatG: number | null;
  sodiumMg: number | null;
};

/**
 * One ingredient awaiting a nutrition-matching decision (#1051): the
 * DQ page's matching-confirmation section, coordinated with the
 * recipe queue above rather than a parallel flow. Confirming a
 * candidate replaces the AI estimate with real-source values for
 * every recipe and meal that uses the ingredient; keeping the
 * estimate settles the row until a better match appears.
 */
export type AdminDataQualityNutritionMatch = {
  nutritionId: string;
  ingredientName: string;
  usageCount: number;
  candidates: AdminDataQualityNutritionCandidate[];
};

type AdminDataQualityFailedOperation =
  | 'generateImage'
  | 'runLinking'
  | 'setProvenance'
  | 'reword'
  | 'makePublic'
  | 'confirmNutritionMatch'
  | 'rejectNutritionMatch';

const failureMessages: Record<AdminDataQualityFailedOperation, string> = {
  generateImage: "Couldn't generate the image. Please try again.",
  runLinking: "Couldn't run the linking pass. Please try again.",
  setProvenance: "Couldn't save the provenance. Please try again.",
  reword: "Couldn't reword the recipe. Please try again.",
  makePublic: "Couldn't make the recipe public. Please try again.",
  confirmNutritionMatch:
    "Couldn't confirm the nutrition match. Please try again.",
  rejectNutritionMatch: "Couldn't keep the AI estimate. Please try again.",
};

const successMessages: Record<AdminDataQualityFailedOperation, string> = {
  generateImage: 'Image generated.',
  runLinking: 'Linking pass completed.',
  setProvenance: 'Provenance saved.',
  reword: 'Recipe reworded.',
  makePublic: 'Recipe made public.',
  confirmNutritionMatch: 'Nutrition match confirmed.',
  rejectNutritionMatch: 'AI estimate kept.',
};

/**
 * How long an outcome toast stays on screen before the page
 * dismisses it (#1085) — the same 4000ms the DS `ToastProvider`
 * gives toasts fired through `toast()`. The page owns the timer,
 * like the DS AdminUsersPage does (#1185): the `Toast` card is
 * presentational and runs no timer of its own, so without this
 * the toast state below would persist until the next operation.
 */
const TOAST_AUTO_DISMISS_MS = 4000;

/** The operation currently running for a row, if any (#1112). */
export type AdminDataQualityPendingOperation = {
  recipeId: string;
  operation: AdminDataQualityFailedOperation;
};

const adminDataQualityIssueKindLabels: Record<
  AdminDataQualityIssueKind,
  string
> = {
  'no-image': 'No image',
  'no-provenance': 'No provenance',
  'never-linked': 'Never linked',
  'unmentioned-ingredient': 'Unmentioned ingredient',
  'missing-ingredient': 'Missing ingredient',
  'collective-mention': 'Collective mention',
  'needs-reword': 'Needs reword',
};

const ISSUE_KINDS = Object.keys(
  adminDataQualityIssueKindLabels,
) as AdminDataQualityIssueKind[];

/** How a source's detail field behaves in the provenance editor. */
type ProvenanceDetailKind = 'url' | 'free-text' | 'none';

/**
 * One provenance source's editor shape: a source whose detail kind is
 * not 'none' always carries the label for its detail field, so the
 * editor never needs a fallback label.
 */
type AdminDataQualityProvenanceOption =
  | {
      value: AdminDataQualityProvenanceSource;
      label: string;
      detail: 'none';
    }
  | {
      value: AdminDataQualityProvenanceSource;
      label: string;
      detail: Exclude<ProvenanceDetailKind, 'none'>;
      detailLabel: string;
    };

const adminDataQualityProvenanceOptions: AdminDataQualityProvenanceOption[] =
  [
    {value: 'original', label: 'Original', detail: 'none'},
    {value: 'ai_generated', label: 'AI generated', detail: 'none'},
    {
      value: 'import_url',
      label: 'Imported from a URL',
      detail: 'url',
      detailLabel: 'Source URL',
    },
    {
      value: 'import_cookbook_photo',
      label: 'Imported from a cookbook photo',
      detail: 'free-text',
      detailLabel: 'Cookbook',
    },
    {value: 'import_text', label: 'Imported from text', detail: 'none'},
    {value: 'import_bulk', label: 'Bulk import', detail: 'none'},
    {value: 'shared_clone', label: 'Shared copy', detail: 'none'},
    {
      value: 'other',
      label: 'Other',
      detail: 'free-text',
      detailLabel: 'Source detail',
    },
    {value: 'unknown', label: 'Unknown', detail: 'none'},
  ];

function provenanceOption(source: AdminDataQualityProvenanceSource) {
  return adminDataQualityProvenanceOptions.find(
    option => option.value === source,
  );
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function warningLabel(warning: AdminDataQualityWarning): string {
  switch (warning.kind) {
    case 'unmentioned-ingredient': {
      return `Unmentioned ingredient: ${warning.ingredientName}`;
    }
    case 'missing-ingredient': {
      return `Missing ingredient: ${warning.ingredientName} (step ${warning.stepNumber})`;
    }
    case 'collective-mention': {
      return `Collective mention: ${warning.term} (step ${warning.stepNumber})`;
    }
  }
}

const nutritionDatasetLabels: Record<string, string> = {
  foundation: 'Foundation Foods',
  sr_legacy: 'SR Legacy',
  branded: 'Branded Foods',
};

function nutritionCandidateSourceLabel(
  candidate: AdminDataQualityNutritionCandidate,
): string {
  const parts = [
    candidate.provenance === 'usda_fdc'
      ? 'USDA FoodData Central'
      : 'Open Food Facts',
  ];
  if (candidate.sourceDataset) {
    parts.push(
      nutritionDatasetLabels[candidate.sourceDataset] ??
        candidate.sourceDataset,
    );
  }
  if (candidate.sourceBrand) {
    parts.push(candidate.sourceBrand);
  }
  parts.push(`match ${Math.round(candidate.score * 100)}%`);
  return parts.join(' · ');
}

function nutritionCandidateValuesLabel(
  candidate: AdminDataQualityNutritionCandidate,
): string {
  const parts: string[] = [];
  if (candidate.caloriesKcal !== null) {
    parts.push(`${candidate.caloriesKcal} cal`);
  }
  if (candidate.proteinG !== null) {
    parts.push(`${candidate.proteinG}g protein`);
  }
  if (candidate.carbsG !== null) {
    parts.push(`${candidate.carbsG}g carbs`);
  }
  if (candidate.fiberG !== null) {
    parts.push(`${candidate.fiberG}g fiber`);
  }
  if (candidate.fatG !== null) {
    parts.push(`${candidate.fatG}g fat`);
  }
  if (candidate.sodiumMg !== null) {
    parts.push(`${candidate.sodiumMg}mg sodium`);
  }
  return parts.length > 0 ? `${parts.join(' · ')} per 100g` : '';
}

const LOADING_ROW_KEYS = ['loading-1', 'loading-2', 'loading-3'] as const;

const actionLabels = {
  cancel: 'Cancel',
  saveProvenance: 'Save provenance',
  generateImage: 'Generate image',
  runLinking: 'Run linking',
  reword: 'Reword',
  makePublic: 'Make public',
} as const;

export type AdminDataQualityPageProps = {
  /**
   * The page footer data (#410): one footer object supplied by the host; see
   * BigFooter.
   */
  footer?: BigFooterData;
  /**
   * The admin section navigation data (#1018): one object supplied by the host
   * naming the admin sections (Tags, Data Quality) as real hrefs with this
   * page's section as `current`; see AdminSectionNav. Absent, the page renders
   * no admin nav (the pre-#1018 rendering).
   */
  adminNav?: AdminSectionNavData;
  /**
   * The data-quality rows to render, one per flagged record the host's check
   * produced.
   */
  rows: AdminDataQualityRow[];
  /**
   * Whether the host is still loading the rows; while true, the page renders
   * its loading state instead of the table.
   */
  loading?: boolean;
  /**
   * Generates the recipe's image; returning `false` (or rejecting) reports
   * failure.
   */
  onGenerateImage: (recipeId: string) => AdminDataQualityOperationResult;
  /** Runs the linking pass; returning `false` (or rejecting) reports failure. */
  onRunLinking: (recipeId: string) => AdminDataQualityOperationResult;
  /**
   * Saves the provenance editor's value; returning `false` (or rejecting)
   * reports failure.
   */
  onSetProvenance: (
    recipeId: string,
    provenance: AdminDataQualityProvenance,
  ) => AdminDataQualityOperationResult;
  /**
   * AI-rewords the recipe (private rows only); returning `false` (or rejecting)
   * reports failure.
   */
  onReword: (recipeId: string) => AdminDataQualityOperationResult;
  /** Makes the recipe public; returning `false` (or rejecting) reports failure. */
  onMakePublic: (recipeId: string) => AdminDataQualityOperationResult;
  /**
   * Pending nutrition-match confirmations (#1051): ingredients whose
   * stored values are unconfirmed AI estimates with proposed USDA /
   * Open Food Facts entries. Absent or empty, the section renders
   * nothing.
   */
  nutritionMatches?: AdminDataQualityNutritionMatch[];
  /**
   * Confirms one proposed entry for an ingredient; returning `false`
   * (or rejecting) reports failure.
   */
  onConfirmNutritionMatch?: (
    nutritionId: string,
    candidateId: string,
  ) => AdminDataQualityOperationResult;
  /**
   * Rejects every proposed entry for an ingredient (the AI estimate
   * stands); returning `false` (or rejecting) reports failure.
   */
  onRejectNutritionMatch?: (
    nutritionId: string,
  ) => AdminDataQualityOperationResult;
  /**
   * Seeds the failed-operation state: the failure toast for the named operation
   * renders from the first frame (for static captures, which never press a
   * control — the TagsPage `initialFailedOperation` pattern).
   */
  initialFailedOperation?: AdminDataQualityFailedOperation | null;
  /**
   * Seeds the success-toast state: the toast naming the named operation renders
   * from the first frame (for static captures, following the
   * `initialFailedOperation` pattern).
   */
  initialToastOperation?: AdminDataQualityFailedOperation | null;
  /**
   * Seeds the in-flight state for a row (for static captures of the busy
   * state); hosts normally leave this unset.
   */
  initialPendingOperation?: AdminDataQualityPendingOperation | null;
  /**
   * Seeds the provenance editor open on the named row (for static captures);
   * hosts normally leave this unset.
   */
  initialEditingProvenanceRecipeId?: string | null;
};

function AdminDataQualityRowHeader({row}: {row: AdminDataQualityRow}) {
  return (
    <>
      <Row
        gap="m"
        wrap
      >
        {row.imageUrl ? (
          <Thumbnail
            variant="row"
            src={row.imageUrl}
            accessibilityLabel={row.title}
          />
        ) : null}
        <Col
          gap="xs"
          grow
          shrink
          flexBasis={0}
          minWidth={0}
        >
          <Text
            variant="strong"
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {row.title}
          </Text>
          <Text
            variant="hint"
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {row.ownerEmail}
          </Text>
          <Text
            variant="hint"
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {row.visibility}
            {' · '}
            {row.provenance
              ? `Provenance: ${provenanceOption(row.provenance.source)?.label ?? row.provenance.source}${row.provenance.detail ? ` — ${row.provenance.detail}` : ''}`
              : 'Provenance: Not set'}
          </Text>
        </Col>
      </Row>
      <Row
        gap="s"
        wrap
      >
        {row.issues.map(kind => (
          <Badge
            key={kind}
            tone="warning"
          >
            {adminDataQualityIssueKindLabels[kind]}
          </Badge>
        ))}
      </Row>
    </>
  );
}

function AdminDataQualityImageAndLinkingActions({
  row,
  generateImagePending,
  runLinkingPending,
  runOperation,
  onGenerateImage,
  onRunLinking,
}: {
  row: AdminDataQualityRow;
  generateImagePending: boolean;
  runLinkingPending: boolean;
  runOperation: (
    operation: AdminDataQualityFailedOperation,
    recipeId: string,
    action: () => AdminDataQualityOperationResult,
  ) => Promise<boolean>;
  onGenerateImage: (recipeId: string) => AdminDataQualityOperationResult;
  onRunLinking: (recipeId: string) => AdminDataQualityOperationResult;
}) {
  return (
    <>
      {row.issues.includes('no-image') ? (
        <Button
          size="sm"
          variant="secondary"
          loading={generateImagePending}
          accessibilityLabel={`Generate image for ${row.title}`}
          onPress={() => {
            void runOperation('generateImage', row.recipeId, () =>
              onGenerateImage(row.recipeId),
            );
          }}
        >
          {actionLabels.generateImage}
        </Button>
      ) : null}
      {row.issues.includes('never-linked') ? (
        <Button
          size="sm"
          variant="secondary"
          loading={runLinkingPending}
          accessibilityLabel={`Run linking for ${row.title}`}
          onPress={() => {
            void runOperation('runLinking', row.recipeId, () =>
              onRunLinking(row.recipeId),
            );
          }}
        >
          {actionLabels.runLinking}
        </Button>
      ) : null}
    </>
  );
}

export function AdminDataQualityPage({
  rows,
  loading = false,
  onGenerateImage,
  onRunLinking,
  onSetProvenance,
  onReword,
  onMakePublic,
  nutritionMatches = [],
  onConfirmNutritionMatch,
  onRejectNutritionMatch,
  initialFailedOperation = null,
  initialToastOperation = null,
  initialPendingOperation = null,
  initialEditingProvenanceRecipeId = null,
  footer,
  adminNav,
}: AdminDataQualityPageProps) {
  const [failedOperation, setFailedOperation] =
    useState<AdminDataQualityFailedOperation | null>(initialFailedOperation);
  const [toastOperation, setToastOperation] =
    useState<AdminDataQualityFailedOperation | null>(initialToastOperation);
  const [pendingOperation, setPendingOperation] =
    useState<AdminDataQualityPendingOperation | null>(initialPendingOperation);
  const [filter, setFilter] = useState<string>('all');
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(
    initialEditingProvenanceRecipeId,
  );
  const [provenanceSource, setProvenanceSource] =
    useState<AdminDataQualityProvenanceSource>('unknown');
  const [provenanceDetail, setProvenanceDetail] = useState('');

  // Whichever toast is on screen (failure wins the render below);
  // a new toast restarts the auto-dismiss timer (#1085).
  const visibleToastOperation = failedOperation ?? toastOperation;
  useEffect(() => {
    if (!visibleToastOperation) return;
    const timer = setTimeout(() => {
      setFailedOperation(null);
      setToastOperation(null);
    }, TOAST_AUTO_DISMISS_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [visibleToastOperation]);

  const runOperation = async (
    operation: AdminDataQualityFailedOperation,
    recipeId: string,
    action: () => AdminDataQualityOperationResult,
  ): Promise<boolean> => {
    setPendingOperation({recipeId, operation});
    setFailedOperation(null);
    setToastOperation(null);
    let succeeded: boolean;
    try {
      const result = await action();
      if (result === false) {
        setFailedOperation(operation);
      } else {
        setFailedOperation(null);
        setToastOperation(operation);
      }
      succeeded = result !== false;
    } catch {
      setFailedOperation(operation);
      succeeded = false;
    }
    setPendingOperation(null);
    return succeeded;
  };

  const isOperationPending = (
    row: AdminDataQualityRow,
    operation: AdminDataQualityFailedOperation,
  ) =>
    pendingOperation?.recipeId === row.recipeId &&
    pendingOperation.operation === operation;

  const startProvenanceEdit = (row: AdminDataQualityRow) => {
    setEditingRecipeId(row.recipeId);
    setProvenanceSource(row.provenance?.source ?? 'unknown');
    setProvenanceDetail(row.provenance?.detail ?? '');
  };

  const selectedOption = provenanceOption(provenanceSource);
  const detailKind = selectedOption?.detail ?? 'none';
  // The option carrying the detail field, when the selected source
  // has one: the union above guarantees its `detailLabel` exists, so
  // the field renders with no fallback label. Null when the selected
  // source has no detail field (or is not a known source).
  const detailFieldOption =
    selectedOption && selectedOption.detail !== 'none'
      ? selectedOption
      : null;
  const urlDetailInvalid =
    detailKind === 'url' && !isValidHttpUrl(provenanceDetail);

  // The Save button is disabled while `urlDetailInvalid`, so this
  // handler only ever runs with a valid (or non-URL) detail.
  const handleSaveProvenance = (row: AdminDataQualityRow) => {
    const detail =
      detailKind === 'none'
        ? null
        : provenanceDetail.trim() === ''
          ? null
          : provenanceDetail.trim();
    void runOperation('setProvenance', row.recipeId, () =>
      onSetProvenance(row.recipeId, {source: provenanceSource, detail}),
    ).then(ok => {
      if (ok) setEditingRecipeId(null);
    });
  };

  const visibleKinds = ISSUE_KINDS.filter(
    kind =>
      (filter === 'all' || filter === kind) &&
      rows.some(row => row.issues.includes(kind)),
  );

  const renderRowHeader = (row: AdminDataQualityRow) => (
    <AdminDataQualityRowHeader row={row} />
  );
  const renderRowWarnings = (row: AdminDataQualityRow) =>
    row.warnings.length > 0 ? (
      <Col gap="xs">
        {row.warnings.map(warning =>
          warning.editorHref ? (
            <TextLink
              key={warningLabel(warning)}
              href={warning.editorHref}
            >
              {warningLabel(warning)}
            </TextLink>
          ) : (
            <Text
              key={warningLabel(warning)}
              variant="hint"
            >
              {warningLabel(warning)}
            </Text>
          ),
        )}
      </Col>
    ) : null;

  const renderProvenanceDetailField = () =>
    detailFieldOption === null ? null : (
      <TextField
        label={detailFieldOption.detailLabel}
        placeholder={
          detailKind === 'url' ? 'https://example.com/recipe' : undefined
        }
        value={provenanceDetail}
        onChangeText={setProvenanceDetail}
        accessibilityLabel={detailFieldOption.detailLabel}
      />
    );

  const renderProvenanceEditorActions = (row: AdminDataQualityRow) => (
    <Row
      gap="s"
      wrap
    >
      <Button
        variant="secondary"
        onPress={() => {
          setEditingRecipeId(null);
        }}
        accessibilityLabel="Cancel provenance edit"
      >
        {actionLabels.cancel}
      </Button>
      <Button
        variant="primary"
        disabled={urlDetailInvalid}
        loading={isOperationPending(row, 'setProvenance')}
        onPress={() => {
          handleSaveProvenance(row);
        }}
        accessibilityLabel={`Save provenance for ${row.title}`}
      >
        {actionLabels.saveProvenance}
      </Button>
    </Row>
  );

  const renderProvenanceEditor = (row: AdminDataQualityRow) => (
    <Col gap="m">
      <SelectField
        label="Provenance source"
        options={adminDataQualityProvenanceOptions.map(option => ({
          value: option.value,
          label: option.label,
        }))}
        value={provenanceSource}
        onValueChange={value => {
          setProvenanceSource(value as AdminDataQualityProvenanceSource);
        }}
      />
      {renderProvenanceDetailField()}
      {urlDetailInvalid ? (
        <Text variant="error">Enter a valid http(s) URL for the source.</Text>
      ) : null}
      {renderProvenanceEditorActions(row)}
    </Col>
  );

  const renderImageAndLinkingActions = (row: AdminDataQualityRow) => (
    <AdminDataQualityImageAndLinkingActions
      row={row}
      generateImagePending={isOperationPending(row, 'generateImage')}
      runLinkingPending={isOperationPending(row, 'runLinking')}
      runOperation={runOperation}
      onGenerateImage={onGenerateImage}
      onRunLinking={onRunLinking}
    />
  );
  const renderProvenanceButton = (row: AdminDataQualityRow) => (
    <Button
      size="sm"
      variant="secondary"
      accessibilityLabel={`Set provenance for ${row.title}`}
      onPress={() => {
        startProvenanceEdit(row);
      }}
    >
      {row.provenance ? 'Edit provenance' : 'Set provenance'}
    </Button>
  );

  const renderRewordButton = (row: AdminDataQualityRow) =>
    row.visibility === 'private' ? (
      <Button
        size="sm"
        variant="secondary"
        loading={isOperationPending(row, 'reword')}
        accessibilityLabel={`Reword ${row.title}`}
        onPress={() => {
          void runOperation('reword', row.recipeId, () =>
            onReword(row.recipeId),
          );
        }}
      >
        {actionLabels.reword}
      </Button>
    ) : null;

  const renderMakePublicButton = (row: AdminDataQualityRow) =>
    row.visibility === 'public' ? null : (
      <Button
        size="sm"
        variant="primary"
        disabled={row.provenance === null}
        loading={isOperationPending(row, 'makePublic')}
        accessibilityLabel={`Make ${row.title} public`}
        onPress={() => {
          void runOperation('makePublic', row.recipeId, () =>
            onMakePublic(row.recipeId),
          );
        }}
      >
        {actionLabels.makePublic}
      </Button>
    );

  const renderRewordAndPublicActions = (row: AdminDataQualityRow) => (
    <>
      {renderRewordButton(row)}
      {renderMakePublicButton(row)}
    </>
  );

  const renderRowActions = (row: AdminDataQualityRow) => (
    <Col gap="s">
      <Row
        gap="s"
        wrap
      >
        {renderImageAndLinkingActions(row)}
        {renderProvenanceButton(row)}
        {renderRewordAndPublicActions(row)}
      </Row>
      {row.visibility !== 'public' && row.provenance === null ? (
        <Text variant="hint">
          Set provenance first — a recipe needs provenance before it can be made
          public.
        </Text>
      ) : null}
    </Col>
  );

  const renderRow = (row: AdminDataQualityRow) => (
    <Card
      key={row.recipeId}
      variant="compact"
    >
      <Col gap="m">
        {renderRowHeader(row)}
        {renderRowWarnings(row)}
        {editingRecipeId === row.recipeId
          ? renderProvenanceEditor(row)
          : renderRowActions(row)}
      </Col>
    </Card>
  );

  const renderNutritionMatchCandidate = (
    match: AdminDataQualityNutritionMatch,
    candidate: AdminDataQualityNutritionCandidate,
  ) => (
    <Row
      key={candidate.candidateId}
      gap="s"
      wrap
    >
      <Col
        gap="xs"
        grow
        shrink
        flexBasis={0}
        minWidth={0}
      >
        <Text
          variant="strong"
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {candidate.matchedName}
        </Text>
        <Text variant="hint">{nutritionCandidateSourceLabel(candidate)}</Text>
        {nutritionCandidateValuesLabel(candidate) ? (
          <Text variant="hint">
            {nutritionCandidateValuesLabel(candidate)}
          </Text>
        ) : null}
        {candidate.provenance === 'open_food_facts' ? (
          <Text variant="hint">
            Data from Open Food Facts contributors, available under the Open
            Database License (ODbL).
          </Text>
        ) : null}
      </Col>
      <Button
        size="sm"
        variant="primary"
        loading={
          pendingOperation?.recipeId === match.nutritionId &&
          pendingOperation.operation === 'confirmNutritionMatch'
        }
        accessibilityLabel={`Confirm match ${candidate.matchedName} for ${match.ingredientName}`}
        onPress={() => {
          if (!onConfirmNutritionMatch) return;
          void runOperation('confirmNutritionMatch', match.nutritionId, () =>
            onConfirmNutritionMatch(match.nutritionId, candidate.candidateId),
          );
        }}
      >
        Confirm match
      </Button>
    </Row>
  );

  const renderNutritionMatches = () =>
    nutritionMatches.length === 0 ||
    !onConfirmNutritionMatch ||
    !onRejectNutritionMatch ? null : (
      <Col gap="s">
        <Text variant="subheading">Nutrition matches to confirm</Text>
        <Text variant="hint">
          These ingredients currently use AI-estimated nutrition values.
          Confirm a source entry to replace the estimate with real values
          everywhere the ingredient is used, or keep the estimate.
        </Text>
        {nutritionMatches.map(match => (
          <Card
            key={match.nutritionId}
            variant="compact"
          >
            <Col gap="m">
              <Col gap="xs">
                <Text
                  variant="strong"
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {match.ingredientName}
                </Text>
                <Text variant="hint">
                  {match.usageCount === 1
                    ? 'AI-estimated values · used by 1 recipe or meal ingredient'
                    : `AI-estimated values · used by ${match.usageCount} recipe or meal ingredients`}
                </Text>
              </Col>
              {match.candidates.map(candidate =>
                renderNutritionMatchCandidate(match, candidate),
              )}
              <Row
                gap="s"
                wrap
              >
                <Button
                  size="sm"
                  variant="secondary"
                  loading={
                    pendingOperation?.recipeId === match.nutritionId &&
                    pendingOperation.operation === 'rejectNutritionMatch'
                  }
                  accessibilityLabel={`Keep AI estimate for ${match.ingredientName}`}
                  onPress={() => {
                    void runOperation(
                      'rejectNutritionMatch',
                      match.nutritionId,
                      () => onRejectNutritionMatch(match.nutritionId),
                    );
                  }}
                >
                  Keep AI estimate
                </Button>
              </Row>
            </Col>
          </Card>
        ))}
      </Col>
    );

  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer>
        <Col gap="xxl">
          <Text variant="title">Data quality</Text>
          {adminNav ? <AdminSectionNav nav={adminNav} /> : null}
          <SelectField
            label="Filter by issue"
            options={[
              {value: 'all', label: 'All issues'},
              ...ISSUE_KINDS.map(kind => ({
                value: kind,
                label: adminDataQualityIssueKindLabels[kind],
              })),
            ]}
            value={filter}
            onValueChange={setFilter}
          />
          {loading ? (
            <LoadingScope active>
              <Col gap="s">
                {LOADING_ROW_KEYS.map(key => (
                  <Card
                    key={key}
                    variant="compact"
                  >
                    <Col gap="s">
                      <BoxSkeleton
                        width={220}
                        height={20}
                      />
                      <BoxSkeleton
                        width={160}
                        height={16}
                      />
                      <BoxSkeleton
                        width={120}
                        height={16}
                      />
                    </Col>
                  </Card>
                ))}
              </Col>
            </LoadingScope>
          ) : rows.length === 0 ? (
            <EmptyState
              title="No recipes need attention."
              body="Every recipe has an image, provenance, linking, and no warnings."
            />
          ) : visibleKinds.length === 0 ? (
            <EmptyState
              title="No recipes match this filter."
              body="Try a different issue kind."
            />
          ) : (
            visibleKinds.map(kind => (
              <Col
                key={kind}
                gap="s"
              >
                <Text variant="subheading">
                  {adminDataQualityIssueKindLabels[kind]}
                </Text>
                {rows
                  .filter(row => row.issues.includes(kind))
                  .map(row => renderRow(row))}
              </Col>
            ))
          )}
          {loading ? null : renderNutritionMatches()}
        </Col>
        {failedOperation ? (
          <Toast
            title={failureMessages[failedOperation]}
            anchored
          />
        ) : toastOperation ? (
          <Toast
            title={successMessages[toastOperation]}
            anchored
          />
        ) : null}
      </ScreenContainer>
    </BigFooterShell>
  );
}
