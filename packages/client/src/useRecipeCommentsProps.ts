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
 * The recipe comments section's host logic, shared by both hosts since
 * #676 (B7 T1, eciperay#552; #438 Part 3 in the app): the section's
 * query, compose/edit draft state, and three mutations live here, and
 * the section crosses into RecipeDetailPage as its `comments` data
 * prop (RecipeCommentsView's view-model). The typed client is passed
 * in by the host. Since B7 T7 (eciperay#557, @spudly/ui 10.0.0) the
 * public recipe page uses this hook too, with `publicList` set: its
 * list query goes through the public comments endpoint carrying the
 * page's share token, and no ownerUserId is passed, so delete
 * eligibility stays author-only there, exactly as the retired composed
 * RecipeCommentsSection behaved on that page.
 *
 * Every mapping is the one the composed sections rendered: the author
 * fallback, the stale hint, the edit/delete eligibility (author, or
 * the recipe owner for delete), and the composer offered only to
 * signed-in viewers. One presentation delta rides with the view: while
 * an error is showing, the view renders its alert in place of the
 * comment list (the composed section rendered the message above the
 * list).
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
