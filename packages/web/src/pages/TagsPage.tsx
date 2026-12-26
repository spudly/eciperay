import {queryKeys} from '@eciperay/client';
import {tagColorNameForHex, warmHarvestTagColors} from '@spudly/ui/themes/tagColors';
import type {TagColorName} from '@spudly/ui/themes/tagColors';
import {
  QueryErrorResetBoundary,
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useState} from 'react';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';
import {
  TAG_COLOR_NAME_OPTIONS,
  TagsPage as TagsPageView,
  type TagsPageProps,
  type TagsPageTag,
} from '@eciperay/client';

import {buildAdminNav} from './adminNav.js';

/**
 * The tags list section (#1229 tranche 1): the page's one read,
 * converted to `useSuspenseQuery`. The query is an ungated read —
 * the `/tags` SSR loader prefetches the same key, so a
 * server-rendered arrival settles from the dehydrated cache
 * without suspending — and a failure throws to the section's
 * QueryErrorBoundary in the host instead of the old silent empty
 * list. Mutations and form state stay in the host (reads only
 * convert); this component receives every other view prop and
 * supplies the tags.
 */
const TagsContent = (props: Omit<TagsPageProps, 'loading' | 'tags'>) => {
  const {data: tags} = useSuspenseQuery({
    queryKey: queryKeys.tags(),
    queryFn: () => eciperay.tags.list(),
  });

  return (
    <TagsPageView
      {...props}
      tags={tags.map(tag => ({...tag, color: tagColorNameForHex(tag.color)}))}
      loading={false}
    />
  );
};

export const TagsPage = () => {
  const [name, setName] = useState('');
  // The form's color is a design-system color NAME (#207); the
  // default is the name for the legacy default hex (#6366f1), and
  // the create call converts back to the stored hex at the boundary.
  const [color, setColor] = useState<TagColorName>('indigo');
  // The inline edit draft (#254), controlled like the create form:
  // starting an edit seeds it from the tag, Save applies it through
  // tags.update(), and Cancel (or a successful save) clears it.
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<TagColorName>('indigo');
  // Save sends only the fields whose final value differs from the
  // value seeded at edit start (typing a change and restoring it is
  // not a change). The color comparison matters because the draft's
  // color is the stored hex projected to a palette name — a lossy
  // projection for non-palette hexes (unknown hexes fall back to
  // gray): sending an "unchanged" color would rewrite the stored hex
  // with the palette hex. Changed-fields-only also means a save
  // seeded from a not-yet-refetched list can never write a stale
  // field back over a just-saved one.
  const [editOriginalName, setEditOriginalName] = useState('');
  const [editOriginalColor, setEditOriginalColor] =
    useState<TagColorName>('indigo');
  const editNameChanged = editName !== editOriginalName;
  const editColorChanged = editColor !== editOriginalColor;
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: () => eciperay.tags.create(name, warmHarvestTagColors[color]),
    onSuccess: () => {
      setName('');
      void queryClient.invalidateQueries({queryKey: queryKeys.tags()});
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => eciperay.tags.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: queryKeys.tags()});
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      eciperay.tags.update(editingTagId!, {
        ...(editNameChanged ? {name: editName} : {}),
        ...(editColorChanged ? {color: warmHarvestTagColors[editColor]} : {}),
      }),
    onSuccess: () => {
      setEditingTagId(null);
      void queryClient.invalidateQueries({queryKey: queryKeys.tags()});
      // Recipe payloads embed their tags (name + color), so a rename
      // must also refresh the recipe lists, recipe details, the
      // shared-with-me lists, and public recipe views or they keep
      // showing the old name/color.
      void queryClient.invalidateQueries({queryKey: queryKeys.recipeLists()});
      void queryClient.invalidateQueries({queryKey: ['recipe']});
      void queryClient.invalidateQueries({queryKey: ['sharedWithMe']});
      void queryClient.invalidateQueries({queryKey: ['publicRecipe']});
      void queryClient.invalidateQueries({queryKey: ['version']});
    },
  });

  // The mutating handlers report failure to the DS page (#374):
  // the page awaits each handler, and resolving `false` (or
  // rejecting) is what renders its page-level error alert. So the
  // handlers drive the mutations with mutateAsync and resolve
  // `true`/`false` from the outcome; onSuccess behavior (clearing
  // the form, closing the editor, invalidating) is unchanged.
  const handleCreate = async () => {
    /* c8 ignore next 3 -- the DS page disables its Add button while the name is blank, so this guard cannot be exercised through the page; it is the host's own backstop if that ever changes */
    if (!name.trim()) {
      return true;
    }
    try {
      await createMutation.mutateAsync();
      return true;
    } catch {
      return false;
    }
  };

  const handleStartEdit = (tag: TagsPageTag) => {
    // While a save is in flight, ignore edit starts: reseeding the
    // draft now would lose it when the pending save's onSuccess
    // clears the editor.
    if (updateMutation.isPending) {
      return;
    }
    setEditingTagId(tag.id);
    setEditName(tag.name);
    setEditColor(tag.color);
    setEditOriginalName(tag.name);
    setEditOriginalColor(tag.color);
  };

  const handleCancelEdit = () => {
    setEditingTagId(null);
  };

  const handleSaveEdit = async () => {
    /* c8 ignore next 3 -- the DS page renders Save only inside the editing tag's editor and disables it while the edit name is blank, so this guard cannot be exercised through the page; it is the host's own backstop if that ever changes */
    if (!editingTagId || !editName.trim()) {
      return true;
    }
    // Nothing changed: saving would send an empty update, so just
    // close the editor like a cancel.
    if (!editNameChanged && !editColorChanged) {
      handleCancelEdit();
      return true;
    }
    try {
      await updateMutation.mutateAsync();
      return true;
    } catch {
      return false;
    }
  };

  const viewProps: Omit<TagsPageProps, 'loading' | 'tags'> = {
    adminNav: buildAdminNav('tags'),
    colorOptions: TAG_COLOR_NAME_OPTIONS,
    name,
    color,
    onNameChange: setName,
    onColorChange: setColor,
    onCreate: handleCreate,
    onDelete: async id => {
      try {
        await deleteMutation.mutateAsync(id);
        return true;
      } catch {
        return false;
      }
    },
    isCreating: createMutation.isPending,
    editingTagId,
    editName,
    editColor,
    onStartEdit: handleStartEdit,
    onEditNameChange: setEditName,
    onEditColorChange: setEditColor,
    onSaveEdit: handleSaveEdit,
    onCancelEdit: handleCancelEdit,
    isUpdating: updateMutation.isPending,
  };

  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={retry => (
            <RouteErrorView
              isNotFound={false}
              action={{label: 'Try again', onPress: retry}}
            />
          )}
        >
          <Suspense
            fallback={<TagsPageView {...viewProps} tags={[]} loading />}
          >
            <TagsContent {...viewProps} />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
