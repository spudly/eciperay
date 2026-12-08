import type {PersonalAccessToken} from '@eciperay/types';
import type {I18n} from '@lingui/core';
import type {Dispatch, SetStateAction} from 'react';

import {errorMessage} from './errorMessage.js';

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

const describeToken = (i18n: I18n, token: PersonalAccessToken): string => {
  const parts = [
    i18n._({
      id: 'profile.tokenCreated',
      message: 'Created {date}',
      values: {date: formatDate(token.createdAt)},
    }),
  ];
  parts.push(
    token.lastUsedAt
      ? i18n._({
          id: 'profile.tokenLastUsed',
          message: 'Last used {date}',
          values: {date: formatDate(token.lastUsedAt)},
        })
      : i18n._({id: 'profile.tokenNeverUsed', message: 'Never used'}),
  );
  return parts.join(' · ');
};

export type AccessTokensPropsArgs = {
  i18n: I18n;
  tokensQuery: {
    data: PersonalAccessToken[] | undefined;
    isLoading: boolean;
    error: unknown;
  };
  tokenName: string;
  setTokenName: Dispatch<SetStateAction<string>>;
  createMutation: {isPending: boolean; mutate: (name: string) => void};
  createdSecret: string | null;
  setCreatedSecret: Dispatch<SetStateAction<string | null>>;
  revokeMutation: {
    isPending: boolean;
    variables: string | undefined;
    mutate: (id: string) => void;
  };
  error: string | null;
  planNotice: string | null;
};

const buildTokenDisplayProps = (args: AccessTokensPropsArgs) => ({
  tokens: (args.tokensQuery.data ?? []).map(token => ({
    id: token.id,
    name: token.name,
    prefix: token.tokenPrefix,
    metaLabel: describeToken(args.i18n, token),
    revoked: Boolean(token.revokedAt),
  })),
  loading: args.tokensQuery.isLoading,
  tokenName: args.tokenName,
  onTokenNameChange: args.setTokenName,
  createdSecret: args.createdSecret,
  onDismissSecret: () => {
    args.setCreatedSecret(null);
  },
});

const buildTokenActionProps = (args: AccessTokensPropsArgs) => ({
  onCreate: () => {
    const name = args.tokenName.trim();
    if (name) {
      args.createMutation.mutate(name);
    }
  },
  isCreating: args.createMutation.isPending,
  revokingId: args.revokeMutation.isPending
    ? args.revokeMutation.variables
    : null,
  onRevoke: (id: string) => {
    args.revokeMutation.mutate(id);
  },
  error:
    args.error ??
    (args.tokensQuery.error ? errorMessage(args.tokensQuery.error) : null),
  planNotice: args.planNotice,
});

export const buildAccessTokensProps = (args: AccessTokensPropsArgs) => ({
  ...buildTokenDisplayProps(args),
  ...buildTokenActionProps(args),
});
