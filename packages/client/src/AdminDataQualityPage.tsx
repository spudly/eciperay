/* eslint-disable max-lines -- single cohesive page component (queue list, filter/grouping, provenance editor, and action state in one definition); splitting it would scatter one page across files (#902 T4) */
import {useEffect, useState, type FC} from 'react';
import {AdminSectionNav} from '@spudly/ui/pages/shared/AdminSectionNav';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {AdminSectionNavData} from '@spudly/ui/pages/shared/AdminSectionNav';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {Badge} from '@spudly/ui/widgets/data/Badge';
import {BoxSkeleton} from '@spudly/ui/widgets/feedback/BoxSkeleton';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Card} from '@spudly/ui/widgets/layout/Card';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {SelectField} from '@spudly/ui/widgets/form/SelectField';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextField} from '@spudly/ui/widgets/form/TextField';
import {TextLink} from '@spudly/ui/widgets/actions/TextLink';
import {Thumbnail} from '@spudly/ui/widgets/data/Thumbnail';
import {Toast} from '@spudly/ui/widgets/feedback/Toast';
import {EmptyState} from '@spudly/ui/views/shared/EmptyState';
import {LoadingScope} from '@spudly/ui/contexts/LoadingScope';

import {
  AdminDataQualityNutritionMatchesSection,
  type AdminDataQualityNutritionMatch,
} from './AdminDataQualityNutritionMatches.js';
import {resizedImageUrl} from './resizedImageUrl.js';

/**
 * AdminDataQualityPage (#993, DS #1137 migration; inlined #1119): the admin
 * data-quality queue, hosted in @eciperay/client (#1033) so web's host renders
 * this module instead of importing the page from @spudly/ui. Until #1119 it
 * delegated to the DS-exported page view (DS exported pages only; its
 * widgets/views were internal), but @spudly/ui v18 removes the page (DS #1159)
 * and exports the widgets/views from the root (DS #1150, #1162/#1164), so this
 * module carries the full implementation, inlined from the DS v17.2 source and
 * composed from the v18 root exports. Behavior is exactly the DS page's.
 */
/**
 * AdminDataQualityPage (#1001, companion to #831): the admin data-quality queue
 * — recipes across ALL users with warnings or missing data, mechanical fixes
 * in-page and editor deep links for editorial warnings; the host wires the
 * aggregate rows and five action endpoints here. While an operation runs for a
 * row (#1118, revising #1112), exactly that operation's button disables with a
 * Spinner in its icon slot (label unchanged); success or failure renders an
 * in-page Toast naming the operation — no page-level error alert — and a
 * resolved row drops out only when the host's data says so.
 */
/**
 * Loading, empty, and grouping: while loading, exactly 3 skeleton rows render
 * and no real content (title and filter stay rendered); an empty queue renders
 * the DS EmptyState, and a filter matching nothing renders it with the filter's
 * own copy. The filter selects one issue kind (or all); with "all" the rows are
 * grouped under one section heading per issue kind they carry (a row with two
 * issues appears under both headings), and with a kind selected only that
 * kind's section renders.
 */
/**
 * Action eligibility follows the row data, as the host's endpoints enforce it
 * (#831, Stephen's 2026-12-03 answers): Generate image only on a no-image row,
 * Run linking only on a never-linked row, Reword only on private recipes, and
 * Make public only on non-public recipes — disabled while provenance is null,
 * with a "Set provenance first" note on the row: provenance is required before
 * a recipe can be made public, and an explicit unknown source satisfies it.
 */
/**
 * Provenance editor: the row's Set/Edit provenance action opens an inline
 * editor — a source select carrying every provenance source (including unknown
 * and import_cookbook_photo) and a detail field whose meaning follows the
 * source: import_url requires a valid http(s) URL detail (Save stays disabled
 * and an error line shows until the detail parses as one),
 * import_cookbook_photo and other take free-text detail, and the remaining
 * sources carry no detail (saved as null).
 */
/**
 * Editorial warnings (unmentioned-ingredient, missing-ingredient,
 * collective-mention) deep-link into the recipe editor via the host's
 * editorHref, or render as plain text without one — the page never invents a
 * destination. Row headers (#1127): title, owner email, and provenance truncate
 * to one line and the header column can shrink (min-width 0), so a long
 * provenance never overflows the card. Admin nav (#1018): with adminNav
 * supplied, AdminSectionNav renders under the title with this section current;
 * the host supplies the destinations.
 */

/**
 * What a mutating handler may return (#374 pattern, as on TagsPage): `false`
 * reports failure, as does a rejection; every other result is success.
 * `unknown` on purpose, so handlers returning an action result stay
 * assignable.
 */
type AdminDataQualityOperationResult = unknown;

type AdminDataQualityIssueKind =
  | 'no-image'
  | 'no-provenance'
  | 'never-linked'
  | 'unmentioned-ingredient'
  | 'missing-ingredient'
  | 'collective-mention'
  | 'missing-step'
  | 'needs-reword';

/**
 * Every provenance source the host's model carries (eciperay #609 + the #831
 * `unknown`).
 */
type AdminDataQualityProvenanceSource =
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
    }
  | {
      kind: 'missing-step';
      preparationTerm: string;
      ingredientId?: string;
      ingredientName?: string;
      instructionId?: string;
      stepNumber?: number;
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
 * How long an outcome toast stays on screen before the page dismisses it
 * (#1085) — the same 4000ms the DS `ToastProvider` gives toasts fired through
 * `toast()`. The page owns the timer, like the DS AdminUsersPage does (#1185):
 * the `Toast` card is presentational and runs no timer of its own, so without
 * this the toast state below would persist until the next operation.
 */
const TOAST_AUTO_DISMISS_MS = 4000;

/** The operation currently running for a row, if any (#1112). */
type AdminDataQualityPendingOperation = {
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
  'missing-step': 'Missing step',
  'needs-reword': 'Needs reword',
};

const ISSUE_KINDS = Object.keys(
  adminDataQualityIssueKindLabels,
) as AdminDataQualityIssueKind[];

/** How a source's detail field behaves in the provenance editor. */
type ProvenanceDetailKind = 'url' | 'free-text' | 'none';

/**
 * One provenance source's editor shape: a source whose detail kind is not
 * 'none' always carries the label for its detail field, so the editor never
 * needs a fallback label.
 */
type AdminDataQualityProvenanceOption =
  | {value: AdminDataQualityProvenanceSource; label: string; detail: 'none'}
  | {
      value: AdminDataQualityProvenanceSource;
      label: string;
      detail: Exclude<ProvenanceDetailKind, 'none'>;
      detailLabel: string;
    };

const adminDataQualityProvenanceOptions: AdminDataQualityProvenanceOption[] = [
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
    case 'missing-step': {
      return warning.stepNumber
        ? `Missing step: ${warning.preparationTerm} (step ${warning.stepNumber})`
        : `Missing step: ${warning.preparationTerm}`;
    }
  }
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

const pageCopy = {
  title: 'Data quality',
  provenanceUrlError: 'Enter a valid http(s) URL for the source.',
  setProvenanceFirst:
    'Set provenance first — a recipe needs provenance before it can be made public.',
  emptyQueueTitle: 'No recipes need attention.',
  emptyFilterTitle: 'No recipes match this filter.',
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
   * Pending nutrition-match confirmations (#1051): ingredients whose stored
   * values are unconfirmed AI estimates with proposed USDA / Open Food Facts
   * entries. Absent or empty, the section renders nothing.
   */
  nutritionMatches?: AdminDataQualityNutritionMatch[];
  /**
   * Confirms one proposed entry for an ingredient; returning `false` (or
   * rejecting) reports failure.
   */
  onConfirmNutritionMatch?: (
    nutritionId: string,
    candidateId: string,
  ) => AdminDataQualityOperationResult;
  /**
   * Rejects every proposed entry for an ingredient (the AI estimate stands);
   * returning `false` (or rejecting) reports failure.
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

type AdminDataQualityRowHeaderProps = {row: AdminDataQualityRow};

/**
 * The row Thumbnail's rendered size (#1270): the DS `Thumbnail`
 * `row` variant is a 64px square, so the resize API is asked for
 * exactly that width instead of downloading the full-size original.
 */
const ROW_THUMBNAIL_WIDTH = 64;

const AdminDataQualityRowHeader: FC<AdminDataQualityRowHeaderProps> = ({
  row,
}) => {
  const thumbnailSrc = resizedImageUrl(row.imageUrl, ROW_THUMBNAIL_WIDTH);
  return (
    <>
      <Row
        gap="m"
        wrap
      >
        {thumbnailSrc ? (
          <Thumbnail
            variant="row"
            src={thumbnailSrc}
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
};

type AdminDataQualityImageAndLinkingActionsProps = {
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
};

const AdminDataQualityImageAndLinkingActions: FC<
  AdminDataQualityImageAndLinkingActionsProps
> = ({
  row,
  generateImagePending,
  runLinkingPending,
  runOperation,
  onGenerateImage,
  onRunLinking,
}) => {
  return (
    <>
      {row.issues.includes('no-image') ? (
        <Button
          size="sm"
          variant="secondary"
          loading={generateImagePending}
          accessibilityLabel={`Generate image for ${row.title}`}
          onPress={() => {
            runOperation('generateImage', row.recipeId, () =>
              onGenerateImage(row.recipeId),
            ).catch(() => null);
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
            runOperation('runLinking', row.recipeId, () =>
              onRunLinking(row.recipeId),
            ).catch(() => null);
          }}
        >
          {actionLabels.runLinking}
        </Button>
      ) : null}
    </>
  );
};

export const AdminDataQualityPage: FC<AdminDataQualityPageProps> = ({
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
}) => {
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
    selectedOption && selectedOption.detail !== 'none' ? selectedOption : null;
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
    runOperation('setProvenance', row.recipeId, () =>
      onSetProvenance(row.recipeId, {source: provenanceSource, detail}),
    )
      .then(ok => {
        if (ok) setEditingRecipeId(null);
      })
      .catch(() => null);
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
        <Text variant="error">{pageCopy.provenanceUrlError}</Text>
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
          runOperation('reword', row.recipeId, () =>
            onReword(row.recipeId),
          ).catch(() => null);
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
          runOperation('makePublic', row.recipeId, () =>
            onMakePublic(row.recipeId),
          ).catch(() => null);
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
        <Text variant="hint">{pageCopy.setProvenanceFirst}</Text>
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

  const renderLoadingRows = () => (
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
  );

  const renderListContent = () => {
    if (loading) return renderLoadingRows();
    if (rows.length === 0) {
      return (
        <EmptyState
          title={pageCopy.emptyQueueTitle}
          body="Every recipe has an image, provenance, linking, and no warnings."
        />
      );
    }
    if (visibleKinds.length === 0) {
      return (
        <EmptyState
          title={pageCopy.emptyFilterTitle}
          body="Try a different issue kind."
        />
      );
    }
    return renderGroupedRows();
  };

  const renderGroupedRows = () =>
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
    ));

  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer>
        <Col gap="xxl">
          <Text variant="title">{pageCopy.title}</Text>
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
          {renderListContent()}
          {!loading &&
          nutritionMatches.length > 0 &&
          onConfirmNutritionMatch &&
          onRejectNutritionMatch ? (
            <AdminDataQualityNutritionMatchesSection
              matches={nutritionMatches}
              confirmingId={
                pendingOperation?.operation === 'confirmNutritionMatch'
                  ? pendingOperation.recipeId
                  : null
              }
              rejectingId={
                pendingOperation?.operation === 'rejectNutritionMatch'
                  ? pendingOperation.recipeId
                  : null
              }
              onConfirm={(nutritionId, candidateId) => {
                runOperation('confirmNutritionMatch', nutritionId, () =>
                  onConfirmNutritionMatch(nutritionId, candidateId),
                ).catch(() => null);
              }}
              onReject={nutritionId => {
                runOperation('rejectNutritionMatch', nutritionId, () =>
                  onRejectNutritionMatch(nutritionId),
                ).catch(() => null);
              }}
            />
          ) : null}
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
};
