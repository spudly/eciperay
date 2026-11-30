import type {RecipeVisibility} from '@eciperay/types';
import type {I18n} from '@lingui/core';
import type {Dispatch, SetStateAction} from 'react';

import {PRIVACY_POLICY_URL} from './legalUrls.js';
import type {useRecipeSharingMutations} from './useRecipeSharingMutations.js';

export const buildPendingSharingProps = (args: {
  i18n: I18n;
  consentRequired: boolean;
  publishingConsent: boolean;
  setPublishingConsent: Dispatch<SetStateAction<boolean>>;
  pendingVisibility: RecipeVisibility | null;
  recipeVisibility: RecipeVisibility;
  sharingMutation: ReturnType<
    typeof useRecipeSharingMutations
  >['sharingMutation'];
}): Record<string, unknown> => {
  const {
    i18n,
    consentRequired,
    publishingConsent,
    setPublishingConsent,
    pendingVisibility,
    recipeVisibility,
    sharingMutation,
  } = args;
  return {
...(consentRequired
  ? {
      consentLabel: i18n._({
        id: 'recipeSharing.consentLabel',
        message: 'Publishing consent',
      }),
      consentDescription: [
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
      ],
      consentChecked: publishingConsent,
      onConsentCheckedChange: setPublishingConsent,
      consentRequired: true,
    }
  : {}),
...(pendingVisibility && pendingVisibility !== recipeVisibility
  ? {
      onSave: () => {
        // The view disables Save until consent is checked, but the
        // hook must not assert consent the user did not give if
        // onSave is invoked while consent is still outstanding.
        if (consentRequired && !publishingConsent) {
          return;
        }
        sharingMutation.mutate({
          visibility: pendingVisibility,
          ...(consentRequired ? {publishingConsent: true} : {}),
        });
      },
      saveLabel: i18n._({
        id: 'recipeSharing.saveLabel',
        message: 'Save sharing settings',
      }),
    }
  : {}),  };
};
