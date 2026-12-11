import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState} from 'react';

import type {TagColorName} from '@spudly/ui';

import {
  adminTagsNavFixture,
  eciperayFooterFixture,
  tagsFixture,
} from './tagsFixtures.js';
import {TagsPage, type TagsPageTag} from './TagsPage.js';

/**
 * Stories for the migrated TagsPage (#1021, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/TagsPage.stories.tsx) beside the page
 * copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there
 * (#1033). The DS stories' states carry over — WithTags,
 * Editing, FailingSaves, and Loading — because the page is
 * fully controlled: the tag list and both form drafts are
 * story-supplied data and the create/save/delete actions are
 * bare intents, exactly as a host supplies them.
 *
 * One adaptation: the DS LoadingOverlay story, which
 * composes the DS-internal SkeletonOverlayFrame to verify
 * the skeleton reproduces the loaded shape, has no host
 * equivalent and is not carried over — the Loading story
 * below covers the skeleton state (the HomePage #1001
 * precedent).
 */
const meta: Meta<typeof TagsPage> = {
  title: 'Pages/TagsPage',
  component: TagsPage,
};

export default meta;
type Story = StoryObj<typeof TagsPage>;

const noop = () => {
  /* noop */
};

/** Static (non-editing) TagsPage props shared by the loading story. */
const staticTagsProps = {
  footer: eciperayFooterFixture,
  adminNav: adminTagsNavFixture,
  colorOptions: tagsFixture.colorOptions,
  onNameChange: noop,
  onColorChange: noop,
  onCreate: noop,
  onDelete: noop,
};

/**
 * The stateful inline-edit story shell: holds the tag list
 * and the editor draft the way a host screen would. `failing`
 * makes every mutating handler report failure (#374);
 * `startEditing` opens the first tag's editor.
 */
function EditableTagsStory({
  initialTags,
  name,
  color,
  startEditing = false,
  failing = false,
}: {
  initialTags: TagsPageTag[];
  name: string;
  color: TagColorName;
  startEditing?: boolean;
  failing?: boolean;
}) {
  const [tags, setTags] = useState<TagsPageTag[]>(initialTags);
  const [editingTagId, setEditingTagId] = useState<string | null>(
    startEditing ? (initialTags[0]?.id ?? null) : null,
  );
  const [editName, setEditName] = useState(initialTags[0]?.name ?? '');
  const [editColor, setEditColor] = useState<TagColorName>(
    initialTags[0]?.color ?? 'indigo',
  );
  return (
    <TagsPage
      footer={eciperayFooterFixture}
      adminNav={adminTagsNavFixture}
      tags={failing ? initialTags : tags}
      name={name}
      color={color}
      colorOptions={tagsFixture.colorOptions}
      onNameChange={noop}
      onColorChange={noop}
      onCreate={failing ? () => false : noop}
      onDelete={failing ? () => false : noop}
      {...(failing ? {initialFailedOperation: 'create' as const} : {})}
      editingTagId={editingTagId}
      editName={editName}
      editColor={editColor}
      onStartEdit={(tag: TagsPageTag) => {
        setEditingTagId(tag.id);
        setEditName(tag.name);
        setEditColor(tag.color);
      }}
      onEditNameChange={setEditName}
      onEditColorChange={setEditColor}
      onSaveEdit={
        failing
          ? () => false
          : () => {
              setTags(current =>
                current.map(tag =>
                  tag.id === editingTagId
                    ? {...tag, name: editName, color: editColor}
                    : tag,
                ),
              );
              setEditingTagId(null);
            }
      }
      onCancelEdit={() => {
        setEditingTagId(null);
      }}
    />
  );
}

/**
 * The page's primary story wires the full inline-edit
 * contract the way a host screen would: rows offer Edit, and
 * the story holds the controlled draft, starting with no
 * editor open. The last row is a preset-style tag (#375):
 * the host marks it `canEdit: false, canDelete: false`, so
 * its row renders the badge with no Edit/Delete actions.
 */
export const WithTags: Story = {
  render: () => (
    <EditableTagsStory
      initialTags={[
        ...tagsFixture.tags,
        {
          id: 'tag-preset',
          name: 'Preset',
          color: 'gray',
          canEdit: false,
          canDelete: false,
        },
      ]}
      name="Baking"
      color="purple"
    />
  ),
};

/**
 * Inline rename: each row offers Edit; starting an edit
 * swaps the row for the name + color form with Save/Cancel.
 * The story holds the draft the way a host screen would.
 */
export const Editing: Story = {
  render: () => (
    <EditableTagsStory
      initialTags={tagsFixture.tags}
      name=""
      color={tagsFixture.colorOptions[0] ?? 'indigo'}
      startEditing
    />
  ),
};

/**
 * Save failures (#374): every mutating handler reports
 * failure (returns `false`), so Add, Save (the first tag's
 * editor is open), and Delete on the other rows each surface
 * the page's own dismissible error alert naming the failed
 * operation. The create failure is also seeded via
 * `initialFailedOperation`, so the alert is already on
 * screen in a static capture.
 */
export const FailingSaves: Story = {
  render: () => (
    <EditableTagsStory
      initialTags={tagsFixture.tags}
      name="Baking"
      color="purple"
      startEditing
      failing
    />
  ),
};

export const Loading: Story = {
  render: () => (
    <TagsPage
      {...staticTagsProps}
      tags={[]}
      loading
      name=""
      color={tagsFixture.colorOptions[0] ?? 'indigo'}
    />
  ),
};
