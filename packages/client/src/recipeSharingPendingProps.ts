import type {RecipeVisibility} from '@eciperay/types';
import type {I18n} from '@lingui/core';
import type {Dispatch, SetStateAction} from 'react';

import {PRIVACY_POLICY_URL} from './legalUrls.js';
import type {useRecipeSharingMutations} from './useRecipeSharingMutations.js';

type PendingSharingArgs = {
  i18n: I18n;
  consentRequired: boolean;
  publishingConsent: boolean;
  setPublishingConsent: Dispatch<SetStateAction<boolean>>;
  pendingVisibility: RecipeVisibility | null;
  recipeVisibility: RecipeVisibility;
  sharingMutation: ReturnType<
    typeof useRecipeSharingMutations
  >['sharingMutation'];
};

const buildConsentDescription = (i18n: I18n) => [
  {
    type: 'text',
    text: i18n._({
      id: 'recipeSharing.consentDescriptionStart',
      message:
        'I understand this recipe may be viewed without signing in and I agree to the',
    }),
  },
  {type: 'text', text: ' '},
  {
    type: 'link',
    label: i18n._({
      id: 'recipeSharing.privacyPolicyLinkLabel',
      message: 'Privacy Policy',
    }),
    href: PRIVACY_POLICY_URL,
  },
  {type: 'text', text: '.'},
];

const buildPendingConsentProps = (
  args: PendingSharingArgs,
): Record<string, unknown> => {
  if (!args.consentRequired) {
    return {};
  }
  return {
    consentLabel: args.i18n._({
      id: 'recipeSharing.consentLabel',
      message: 'Publishing consent',
    }),
    consentDescription: buildConsentDescription(args.i18n),
    consentChecked: args.publishingConsent,
    onConsentCheckedChange: args.setPublishingConsent,
    consentRequired: true,
  };
};

const buildPendingSaveProps = (
  args: PendingSharingArgs,
): Record<string, unknown> => {
  const {pendingVisibility, recipeVisibility} = args;
  if (!pendingVisibility || pendingVisibility === recipeVisibility) {
    return {};
  }
  return {
    onSave: () => {
      // The view disables Save until consent is checked, but the
      // hook must not assert consent the user did not give if
      // onSave is invoked while consent is still outstanding.
      if (args.consentRequired && !args.publishingConsent) {
        return;
      }
      args.sharingMutation.mutate({
        visibility: pendingVisibility,
        ...(args.consentRequired ? {publishingConsent: true} : {}),
      });
    },
    saveLabel: args.i18n._({
      id: 'recipeSharing.saveLabel',
      message: 'Save sharing settings',
    }),
  };
};

export const buildPendingSharingProps = (
  args: PendingSharingArgs,
): Record<string, unknown> => ({
  ...buildPendingConsentProps(args),
  ...buildPendingSaveProps(args),
});
