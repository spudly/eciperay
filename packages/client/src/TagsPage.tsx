/* eslint-disable max-lines -- single cohesive page component (tag list, editing, and save state in one definition); splitting it would scatter one page across files (#902 T4) */
import {useState, type FC} from 'react';
import {AdminSectionNav} from '@spudly/ui/pages/shared/AdminSectionNav';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {AdminSectionNavData} from '@spudly/ui/pages/shared/AdminSectionNav';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {Badge} from '@spudly/ui/widgets/data/Badge';
import {BoxSkeleton} from '@spudly/ui/widgets/feedback/BoxSkeleton';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Card} from '@spudly/ui/widgets/layout/Card';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {ColorPickerField} from '@spudly/ui/widgets/form/ColorPickerField';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextField} from '@spudly/ui/widgets/form/TextField';
import {TrailingActionsRow} from '@spudly/ui/widgets/actions/TrailingActionsRow';
import {LoadingScope} from '@spudly/ui/contexts/LoadingScope';
import type {TagColorName} from '@spudly/ui/themes/tagColors';

/**
 * TagsPage (#1021, DS #1137 migration): the tag management view and its ONLY
 * host module (Stephen, 2026-12-09) — the full implementation is copied from
 * the DS page source into @eciperay/client so the DS original can be deleted
 * (the migration's step 5, spudly/design-system#1164) and page changes no
 * longer wait on a DS release. Both hosts render this module; the tags query
 * and the create/delete mutations stay host-side.
 */

/**
 * The page's fixed copy, hard-coded in the DS source (where the DS tracked it
 * in its hardCodedCopyBaseline) and carried with the copy: the title and the
 * create/edit/display action labels.
 */
const pageCopy = {
  title: 'Tags',
  tagNamePlaceholder: 'Tag name',
  addLabel: 'Add',
  editLabel: 'Edit',
  deleteLabel: 'Delete',
  cancelLabel: 'Cancel',
  saveLabel: 'Save',
};

/**
 * TagsPage: the tag management view — renders the controlled create form and
 * the tag list and reports intents; the host keeps the tags query and the
 * mutations. Rows offer Edit / Delete only where the tag's canEdit / canDelete
 * flags allow (#375); a handler returning false (or rejecting) surfaces the
 * page-level error Alert naming the failed operation (#374); while loading, the
 * list renders exactly 3 skeleton rows (#278). With `adminNav`, AdminSectionNav
 * renders under the title (#1018).
 */

/**
 * What a mutating handler (create / save-edit / delete) may return (#374):
 * `false` — synchronously or from a promise — reports failure, as does a
 * rejection or throw; every other result is success. The type is `unknown` on
 * purpose: the pre-#374 contract typed the handlers `() => void`, which
 * silently discarded return values, so existing handlers returning a created
 * tag, a mutation result, or a promise of any of those must keep typechecking
 * unchanged — the page only ever compares against `false`.
 */
export type TagsPageOperationResult = unknown;

type TagsPageFailedOperation = 'create' | 'update' | 'delete';

const tagsPageFailureMessages: Record<TagsPageFailedOperation, string> = {
  create: "Couldn't create the tag. Please try again.",
  update: "Couldn't save the tag changes. Please try again.",
  delete: "Couldn't delete the tag. Please try again.",
};

export type TagsPageTag = {
  id: string;
  name: string;
  /**
   * The tag's color: a DS tag color token name, strictly typed (a raw hex is a
   * compile error). The host converts stored tag data to a name through
   * `tagColorNameForHex` before passing tags in.
   */
  color: TagColorName;
  /**
   * Whether this tag's row offers the Edit action (#375): the host sets `false`
   * for tags its server will not let the caller update (preset tags). Absent
   * means eligible — the row offers Edit whenever the host supplies
   * `onStartEdit`.
   */
  canEdit?: boolean;
  /**
   * Whether this tag's row offers the Delete action (#375): the host sets
   * `false` for tags its server will not let the caller delete (preset tags).
   * Absent means eligible — the row offers Delete, as every row did before
   * #375.
   */
  canDelete?: boolean;
};

export type TagsPageProps = {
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
  /** The existing tags to list, in display order; each renders as one tag row. */
  tags: TagsPageTag[];
  /**
   * Whether the host is still loading the tags; while true, the page renders
   * its loading state.
   */
  loading?: boolean;
  /** The controlled value of the create form's name field. */
  name: string;
  /** The form's color value: a tag color token name. */
  color: TagColorName;
  /** The selectable swatches, as tag color token names — host-supplied. */
  colorOptions: TagColorName[];
  /**
   * Reports each edit to the create form's name field so the host can update
   * `name`.
   */
  onNameChange: (value: string) => void;
  /** Reports the color picked for the new tag, as a tag color token name. */
  onColorChange: (value: TagColorName) => void;
  /** Creates the tag; returning `false` (or rejecting) reports failure (#374). */
  onCreate: () => TagsPageOperationResult;
  /** Deletes the tag; returning `false` (or rejecting) reports failure (#374). */
  onDelete: (id: string) => TagsPageOperationResult;
  /**
   * Whether tag creation is in flight; while true, the create action shows its
   * pending state.
   */
  isCreating?: boolean;
  /** Id of the tag whose row is showing the inline edit form, if any. */
  editingTagId?: string | null;
  /** The edit form's name draft (controlled, like the create form). */
  editName?: string;
  /** The edit form's color draft: a tag color token name. */
  editColor?: TagColorName;
  /**
   * Starts an inline edit of the given tag; the host seeds the edit draft from
   * it. When omitted, rows offer no Edit action.
   */
  onStartEdit?: (tag: TagsPageTag) => void;
  /** Reports each edit to the inline edit form's name draft. */
  onEditNameChange?: (value: string) => void;
  /**
   * Reports the color picked in the inline edit form, as a tag color token
   * name.
   */
  onEditColorChange?: (value: TagColorName) => void;
  /**
   * Applies the edit draft to the tag named by `editingTagId`; returning
   * `false` (or rejecting) reports failure (#374).
   */
  onSaveEdit?: () => TagsPageOperationResult;
  /** Cancels the inline edit, discarding the edit draft. */
  onCancelEdit?: () => void;
  /**
   * Whether saving the inline edit is in flight; while true, the edit form
   * shows its pending state.
   */
  isUpdating?: boolean;
  /**
   * Seeds the page's failed-operation state (#374): the error alert for the
   * named operation renders from the first frame, before any handler runs.
   * Hosts normally leave this unset, but a static capture (the Android
   * visual-regression driver, a Chromatic snapshot) never presses a control, so
   * the FailingSaves story seeds `"create"` to pin the error surface
   * deterministically. The copy stays the page's own; this names an operation,
   * never a message.
   */
  initialFailedOperation?: TagsPageFailedOperation | null;
};

// The dummy skeleton rows for the loading list (#278): exactly
// 3, from a frozen module-level constant — never generated per
// render (the CheckboxSelectList convention).
const LOADING_TAG_KEYS = ['loading-1', 'loading-2', 'loading-3'] as const;

export const TagsPage: FC<TagsPageProps> = ({
  tags,
  loading = false,
  name,
  color,
  colorOptions,
  onNameChange,
  onColorChange,
  onCreate,
  onDelete,
  isCreating = false,
  editingTagId = null,
  editName = '',
  editColor,
  onStartEdit,
  onEditNameChange,
  onEditColorChange,
  onSaveEdit,
  onCancelEdit,
  isUpdating = false,
  initialFailedOperation = null,
  footer,
  adminNav,
}) => {
  const [failedOperation, setFailedOperation] =
    useState<TagsPageFailedOperation | null>(initialFailedOperation);

  const runOperation = async (
    operation: TagsPageFailedOperation,
    action: () => TagsPageOperationResult,
  ) => {
    try {
      const result = await action();
      setFailedOperation(result === false ? operation : null);
    } catch {
      setFailedOperation(operation);
    }
  };

  const handleCreate = () => {
    runOperation('create', onCreate).catch(() => null);
  };

  const handleSaveEdit = () => {
    runOperation('update', () => onSaveEdit?.()).catch(() => null);
  };

  const handleDelete = (id: string) => {
    runOperation('delete', () => onDelete(id)).catch(() => null);
  };

  const renderLoadingTagActions = () => (
    <>
      {onStartEdit ? (
        <Button
          ghost
          size="sm"
          accessibilityLabel="Edit tag"
        >
          {pageCopy.editLabel}
        </Button>
      ) : null}
      <Button
        ghost
        size="sm"
        variant="danger"
        accessibilityLabel="Delete tag"
      >
        {pageCopy.deleteLabel}
      </Button>
    </>
  );

  const renderLoadingTagRow = (key: string) => (
    <Card
      key={key}
      variant="compact"
    >
      <TrailingActionsRow
        leading={
          <BoxSkeleton
            width={96}
            height={24}
          />
        }
      >
        {renderLoadingTagActions()}
      </TrailingActionsRow>
    </Card>
  );

  const renderLoadingTagRows = () => (
    <LoadingScope active>
      <Col gap="s">{LOADING_TAG_KEYS.map(renderLoadingTagRow)}</Col>
    </LoadingScope>
  );

  const renderEditTagButtons = () => (
    <>
      <Button
        variant="secondary"
        disabled={isUpdating}
        onPress={() => {
          onCancelEdit?.();
        }}
        accessibilityLabel="Cancel"
      >
        {pageCopy.cancelLabel}
      </Button>
      <Button
        variant="primary"
        disabled={!editName.trim() || isUpdating}
        onPress={handleSaveEdit}
        accessibilityLabel="Save"
      >
        {pageCopy.saveLabel}
      </Button>
    </>
  );

  const renderEditTagActions = (tag: TagsPageTag) => (
    <TrailingActionsRow
      leading={
        <ColorPickerField
          colors={colorOptions}
          value={editColor ?? tag.color}
          onChange={value => {
            onEditColorChange?.(value);
          }}
        />
      }
    >
      {renderEditTagButtons()}
    </TrailingActionsRow>
  );

  const renderEditTagRow = (tag: TagsPageTag) => (
    <Card
      key={tag.id}
      variant="compact"
    >
      <Col gap="m">
        <TextField
          placeholder={pageCopy.tagNamePlaceholder}
          value={editName}
          onChangeText={value => {
            onEditNameChange?.(value);
          }}
          accessibilityLabel={`Rename tag ${tag.name}`}
        />
        {renderEditTagActions(tag)}
      </Col>
    </Card>
  );

  const renderDisplayTagActions = (tag: TagsPageTag) => (
    <>
      {onStartEdit && tag.canEdit !== false ? (
        <Button
          ghost
          size="sm"
          accessibilityLabel={`Edit tag ${tag.name}`}
          onPress={() => {
            onStartEdit(tag);
          }}
        >
          {pageCopy.editLabel}
        </Button>
      ) : null}
      {tag.canDelete === false ? null : (
        <Button
          ghost
          size="sm"
          variant="danger"
          accessibilityLabel={`Delete tag ${tag.name}`}
          onPress={() => {
            handleDelete(tag.id);
          }}
        >
          {pageCopy.deleteLabel}
        </Button>
      )}
    </>
  );

  const renderDisplayTagRow = (tag: TagsPageTag) => (
    <Card
      key={tag.id}
      variant="compact"
    >
      <TrailingActionsRow leading={<Badge color={tag.color}>{tag.name}</Badge>}>
        {renderDisplayTagActions(tag)}
      </TrailingActionsRow>
    </Card>
  );

  const renderTagRow = (tag: TagsPageTag) =>
    editingTagId === tag.id && tag.canEdit !== false
      ? renderEditTagRow(tag)
      : renderDisplayTagRow(tag);

  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer>
        <Col gap="xxl">
          <Text variant="title">{pageCopy.title}</Text>
          {adminNav ? <AdminSectionNav nav={adminNav} /> : null}
          {failedOperation ? (
            <Alert
              severity="error"
              dismissible
              onDismiss={() => {
                setFailedOperation(null);
              }}
            >
              {tagsPageFailureMessages[failedOperation]}
            </Alert>
          ) : null}
          <Col gap="m">
            <TextField
              placeholder={pageCopy.tagNamePlaceholder}
              value={name}
              onChangeText={onNameChange}
            />
            <TrailingActionsRow
              leading={
                <ColorPickerField
                  colors={colorOptions}
                  value={color}
                  onChange={onColorChange}
                />
              }
            >
              <Button
                variant="primary"
                disabled={!name.trim() || isCreating}
                onPress={handleCreate}
                accessibilityLabel="Add"
              >
                {pageCopy.addLabel}
              </Button>
            </TrailingActionsRow>
          </Col>
          {loading ? (
            renderLoadingTagRows()
          ) : (
            <Col gap="s">{tags.map(renderTagRow)}</Col>
          )}
        </Col>
      </ScreenContainer>
    </BigFooterShell>
  );
};
