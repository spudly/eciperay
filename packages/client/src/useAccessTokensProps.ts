import {useLingui} from '@lingui/react';
import type {QueryClient} from '@tanstack/react-query';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import type {Dispatch, SetStateAction} from 'react';
import {useState} from 'react';

import {buildAccessTokensProps} from './accessTokensPropsBuilders.js';
import {useAuth} from './AuthProvider.js';
import {apiTokensPowerNotice} from './billingCopy.js';
import type {EciperayClient} from './createEciperayClient.js';
import {errorMessage} from './errorMessage.js';
import {queryKeys} from './queryKeys.js';
import {
  useAnalyticsLogger,
  type AnalyticsLogger,
} from './useAnalyticsLogger.js';

// DS 14: ProfilePage renders the AccessTokensPanel itself from the
// `accessTokens` data prop (#511), so this hook is the section's host
// logic — the token and entitlement queries and the create/revoke
// mutations — returning the data-prop view-model. Shared by both
// hosts since #676 (the web and app copies were mirrors); the typed
// client is passed in by the host. The security rule stands: token
// handling stays host-side via the client, only display state crosses.

const invalidateTokens = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({queryKey: queryKeys.personalAccessTokens()});

const useTokensQuery = (client: EciperayClient) =>
  useQuery({
    queryKey: queryKeys.personalAccessTokens(),
    queryFn: () => client.account.listPersonalAccessTokens(),
  });

const usePlanNotice = (client: EciperayClient, userId: string) => {
  // Token creation is Power-gated server-side. When the entitlement is
  // known to be below Power, show the explainer instead of a form that
  // would only fail with plan_required. When the entitlement is unknown
  // (still loading, or its fetch failed) planNotice stays null and the
  // form shows — token management is never bricked by an outage here.
  const entitlementQuery = useQuery({
    queryKey: queryKeys.entitlement(userId),
    queryFn: () => client.account.getEntitlement(),
  });
  return entitlementQuery.data && entitlementQuery.data.plan !== 'power'
    ? apiTokensPowerNotice(entitlementQuery.data.plan)
    : null;
};

type TokenMutationSetters = {
  setCreatedSecret: Dispatch<SetStateAction<string | null>>;
  setTokenName: Dispatch<SetStateAction<string>>;
  setError: Dispatch<SetStateAction<string | null>>;
};

const useCreateTokenMutation = (
  client: EciperayClient,
  queryClient: QueryClient,
  setters: TokenMutationSetters,
  logger: AnalyticsLogger,
) =>
  useMutation({
    mutationFn: (name: string) =>
      client.account.createPersonalAccessToken(name),
    onSuccess: data => {
      setters.setCreatedSecret(data.token);
      setters.setTokenName('');
      setters.setError(null);
      invalidateTokens(queryClient).catch((error: unknown) => {
        logger.warn('failed to refresh access tokens after a token change', {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    },
    onError: mutationError => {
      setters.setError(errorMessage(mutationError));
    },
  });

const useRevokeTokenMutation = (
  client: EciperayClient,
  queryClient: QueryClient,
  setters: TokenMutationSetters,
  logger: AnalyticsLogger,
) =>
  useMutation({
    mutationFn: (id: string) => client.account.revokePersonalAccessToken(id),
    onSuccess: () => {
      setters.setError(null);
      invalidateTokens(queryClient).catch((error: unknown) => {
        logger.warn('failed to refresh access tokens after a token change', {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    },
    onError: mutationError => {
      setters.setError(errorMessage(mutationError));
    },
  });

const useTokenMutations = (
  client: EciperayClient,
  setters: TokenMutationSetters,
) => {
  const queryClient = useQueryClient();
  const logger = useAnalyticsLogger();
  const createMutation = useCreateTokenMutation(
    client,
    queryClient,
    setters,
    logger,
  );
  const revokeMutation = useRevokeTokenMutation(
    client,
    queryClient,
    setters,
    logger,
  );
  return {createMutation, revokeMutation};
};

export const useAccessTokensProps = (client: EciperayClient) => {
  const {i18n} = useLingui();
  const {session} = useAuth();
  const [tokenName, setTokenName] = useState('');
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tokensQuery = useTokensQuery(client);
  const setters = {setCreatedSecret, setTokenName, setError};
  const planNotice = usePlanNotice(client, session?.user.id ?? 'anonymous');
  const {createMutation, revokeMutation} = useTokenMutations(client, setters);
  return buildAccessTokensProps({
    i18n,
    tokensQuery,
    tokenName,
    setTokenName,
    createMutation,
    createdSecret,
    setCreatedSecret,
    revokeMutation,
    error,
    planNotice,
  });
};
