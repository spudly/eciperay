import type {RecipeComment} from '@eciperay/types';
import {useLingui} from '@lingui/react';
import {useQuery} from '@tanstack/react-query';
import {useState} from 'react';

import {useAuth} from './AuthProvider.js';
import type {EciperayClient} from './createEciperayClient.js';
import {queryKeys} from './queryKeys.js';
import {buildRecipeCommentsProps} from './recipeCommentsPropsBuilders.js';
import {useRecipeCommentMutations} from './useRecipeCommentMutations.js';
import type {RecipeCommentsViewProps} from './ui/recipeDetailViewComponents.js';

export type UseRecipeCommentsPropsOptions = {
  recipeId: string;
  ownerUserId?: string;
  shareToken?: string;
  publicList?: boolean;
  /**
   * Web (#418): a rejected create, update, or delete keeps its
   * draft/edit text and surfaces the server's reason through the
   * view's `error` prop. The app leaves mutation failures silent, as
   * its section behaved — only the list query's error crosses.
   */
  surfaceMutationErrors?: boolean;
};

/**
 * Recipe comments host logic, shared by both hosts since #676: query,
 * draft state, and mutations live here; the section crosses into
 * RecipeDetailPage as its `comments` prop. The public recipe page uses
 * it too with `publicList` (public endpoint + share token, no
 * ownerUserId, so delete stays author-only). Mappings preserve the old
 * sections: author fallback, stale hint, edit/delete eligibility, and
 * composer only for signed-in viewers; errors render in place of the list.
 */

const useCommentDraftState = () => {
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  return {
    draft,
    setDraft,
    editingId,
    setEditingId,
    editDraft,
    setEditDraft,
    commentError,
    setCommentError,
  };
};

type CommentDraftState = ReturnType<typeof useCommentDraftState>;

const useCommentsQuery = (client: EciperayClient, options: Options) => {
  const {recipeId, shareToken, publicList = false} = options;
  const commentsQueryKey = publicList
    ? queryKeys.recipeComments(recipeId, shareToken)
    : queryKeys.recipeComments(recipeId);
  const query = useQuery({
    queryKey: commentsQueryKey,
    queryFn: () =>
      publicList
        ? client.recipes.listPublicComments(recipeId, {shareToken})
        : client.recipes.listComments(recipeId),
    // The public page calls this hook before its recipe has loaded
    // (empty id); the detail hosts always have an id.
    enabled: recipeId.length > 0,
  });
  const comments: RecipeComment[] = Array.isArray(query.data)
    ? query.data
    : [];
  return {commentsQueryKey, comments, ...query};
};

type Options = UseRecipeCommentsPropsOptions;

type CommentsMutationsArgs = {
  client: EciperayClient;
  options: Options;
  commentsQueryKey: readonly unknown[];
  i18n: ReturnType<typeof useLingui>['i18n'];
  state: CommentDraftState;
};

const useCommentsMutations = (args: CommentsMutationsArgs) =>
  useRecipeCommentMutations({
    client: args.client,
    recipeId: args.options.recipeId,
    commentsQueryKey: args.commentsQueryKey,
    surfaceMutationErrors: args.options.surfaceMutationErrors ?? false,
    i18n: args.i18n,
    setDraft: args.state.setDraft,
    setEditingId: args.state.setEditingId,
    setEditDraft: args.state.setEditDraft,
    setCommentError: args.state.setCommentError,
  });

export const useRecipeCommentsProps = (
  client: EciperayClient,
  options: UseRecipeCommentsPropsOptions,
): RecipeCommentsViewProps => {
  const {i18n} = useLingui();
  const {session} = useAuth();
  const state = useCommentDraftState();
  const query = useCommentsQuery(client, options);
  const mutations = useCommentsMutations({
    client,
    options,
    commentsQueryKey: query.commentsQueryKey,
    i18n,
    state,
  });
  return buildRecipeCommentsProps({
    i18n,
    currentUserId: session?.user.id,
    ownerUserId: options.ownerUserId,
    state,
    query,
    mutations,
  });
};
