import {
  CONSENT_PREFERENCES_URL,
  errorMessage,
  PRIVACY_POLICY_URL,
  queryKeys,
  TERMS_OF_SERVICE_URL,
  useAccessTokensProps,
  useAuth,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useEffect, useState} from 'react';
import {Alert} from 'react-native';
import type {AuthorDisplaySettings} from '@eciperay/types';

import {ProfilePage} from '@spudly/ui/pages/eciperay/ProfilePage';
import type {ProfilePageFamilySharing} from '@spudly/ui/pages/eciperay/ProfilePage';

import {useNutritionGoalsProps} from '../hosts/profile/NutritionGoalsSection';
import {useFeedbackPreferenceProps} from '../hosts/profile/FeedbackPreferenceSection';
import {eciperay} from '../lib/api';
import {tagsHref} from '../lib/deepLinks';
import {supabase} from '../lib/supabase';

type FamilyGrant = ProfilePageFamilySharing['grants'][number];

const grantLabel = (grant: FamilyGrant): string =>
  grant.recipientDisplayName
    ? `${grant.recipientDisplayName} (${grant.recipientEmail})`
    : grant.recipientEmail;

export const ProfileScreen = () => {
  const {i18n} = useLingui();
  const {session} = useAuth();
  const queryClient = useQueryClient();

  // Tag management is admin-only (#621): the Tags link on the profile
  // page is only offered to admins.
  const {
    data: me,
    isError: meLoadFailed,
    error: meLoadError,
    refetch: refetchMe,
  } = useQuery({
    queryKey: queryKeys.currentUser(session?.user?.id ?? 'anonymous'),
    queryFn: () => eciperay.auth.me(),
  });

  const [authorDisplay, setAuthorDisplay] = useState<AuthorDisplaySettings>({
    displayName: '',
    showOnPublicRecipes: true,
  });
  const [authorDisplayError, setAuthorDisplayError] = useState<string | null>(
    null,
  );

  // Scope the cache entry to the account, as the web profile does for
  // its account-scoped keys: a shared QueryClient outlives a switch.
  const authorDisplayUserId = session?.user?.id ?? 'anonymous';
  const {
    data: savedAuthorDisplay,
    isError: authorDisplayLoadFailed,
    error: authorDisplayLoadError,
  } = useQuery({
    queryKey: queryKeys.authorDisplay(authorDisplayUserId),
    queryFn: () => eciperay.account.getAuthorDisplay(),
  });

  useEffect(() => {
    if (savedAuthorDisplay) {
      setAuthorDisplay(savedAuthorDisplay);
    }
  }, [savedAuthorDisplay]);

  const saveAuthorDisplayMutation = useMutation({
    mutationFn: () => eciperay.account.putAuthorDisplay(authorDisplay),
    onSuccess: data => {
      setAuthorDisplay(data);
      setAuthorDisplayError(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.authorDisplay(authorDisplayUserId),
      });
      void queryClient.invalidateQueries({queryKey: ['publicRecipeDiscovery']});
    },
    onError: error => {
      setAuthorDisplayError(errorMessage(error));
    },
  });

  // --- Show less like this (#623) ---
  const showLessUserId = session?.user?.id ?? 'anonymous';
  const [showLessError, setShowLessError] = useState<string | null>(null);

  const {
    data: showLessEntries = [],
    isLoading: showLessLoading,
    isError: showLessLoadFailed,
  } = useQuery({
    queryKey: queryKeys.showLess(showLessUserId),
    queryFn: () => eciperay.discovery.listShowLess(),
  });

  const undoShowLessMutation = useMutation({
    mutationFn: (sourceRecipeId: string) =>
      eciperay.discovery.undoShowLess(sourceRecipeId),
    onSuccess: () => {
      setShowLessError(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.showLess(showLessUserId),
      });
      // The undo restores similar recipes' ranking in discovery.
      void queryClient.invalidateQueries({queryKey: ['publicRecipeDiscovery']});
    },
    onError: error => {
      setShowLessError(errorMessage(error));
    },
  });

  // --- Hidden recipes (#794 R1) ---
  const hiddenUserId = session?.user?.id ?? 'anonymous';
  const [hiddenError, setHiddenError] = useState<string | null>(null);

  const {
    data: hiddenEntries = [],
    isLoading: hiddenLoading,
    isError: hiddenLoadFailed,
    error: hiddenLoadError,
  } = useQuery({
    queryKey: queryKeys.hiddenRecipes(hiddenUserId),
    queryFn: () => eciperay.discovery.listHidden(),
  });

  const unhideMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.discovery.unhide(recipeId),
    onSuccess: () => {
      setHiddenError(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.hiddenRecipes(hiddenUserId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.savedRecipes(hiddenUserId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.discoveryFeed(hiddenUserId),
      });
      // The unhide restores the recipe to discovery surfaces.
      void queryClient.invalidateQueries({queryKey: ['publicRecipeDiscovery']});
    },
    onError: error => {
      setHiddenError(errorMessage(error));
    },
  });

  // --- Family sharing (#617) ---
  const familySharingUserId = session?.user?.id ?? 'anonymous';
  const [familyEmail, setFamilyEmail] = useState('');
  const [familyError, setFamilyError] = useState<string | null>(null);

  const {
    data: familyGrants = [],
    isLoading: familyLoading,
    isError: familyLoadFailed,
    error: familyLoadError,
  } = useQuery({
    queryKey: queryKeys.familySharing(familySharingUserId),
    queryFn: () => eciperay.account.listFamilySharing(),
  });

  const invalidateFamily = () =>
    queryClient.invalidateQueries({
      queryKey: queryKeys.familySharing(familySharingUserId),
    });

  const addFamilyMutation = useMutation({
    mutationFn: (email: string) => eciperay.account.createFamilySharing(email),
    onSuccess: () => {
      setFamilyEmail('');
      setFamilyError(null);
      void invalidateFamily();
    },
    onError: error => {
      setFamilyError(errorMessage(error));
    },
  });

  const removeFamilyMutation = useMutation({
    mutationFn: (recipientUserId: string) =>
      eciperay.account.deleteFamilySharing(recipientUserId),
    onSuccess: () => {
      setFamilyError(null);
      void invalidateFamily();
    },
    onError: error => {
      setFamilyError(errorMessage(error));
    },
  });

  const handleRemoveFamily = (grant: FamilyGrant) => {
    Alert.alert(
      'Remove family sharing',
      `Remove family sharing for ${grantLabel(grant)}? They will no longer see your private recipes unless a recipe was shared with them individually.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            // Same retry rule as Add: the new request starts clean.
            setFamilyError(null);
            removeFamilyMutation.mutate(grant.recipientUserId);
          },
        },
      ],
    );
  };

  const accessTokens = useAccessTokensProps(eciperay);
  const nutritionGoals = useNutritionGoalsProps();
  const feedbackPreference = useFeedbackPreferenceProps();

  // DS ProfilePage has no generic section slots (#685): every
  // section it covers crosses as a data prop — nutritionGoals,
  // accessTokens, feedbackPreferenceSection, and (since #666 /
  // DS #873) authorDisplay, showLess, and familySharing — plus the
  // legalLinks below. The profile-load error crosses the same way
  // since DS #987 / @spudly/ui 16.2.0: the host passes the error
  // message and retry callback only via `errorMessage` / `onRetry`,
  // and the page renders its error Alert in place of the sections.
  return (
    <ProfilePage
      errorMessage={
        meLoadFailed
          ? `Could not load your profile: ${errorMessage(meLoadError)}`
          : null
      }
      onRetry={() => {
        void refetchMe();
      }}
      email={session?.user.email ?? null}
      tagsHref={me?.isAdmin ? tagsHref : undefined}
      onSignOut={() => {
        void supabase.auth.signOut();
      }}
      legalLinks={[
        {label: 'Privacy Policy', href: PRIVACY_POLICY_URL},
        {label: 'Terms of Service', href: TERMS_OF_SERVICE_URL},
        {
          label: 'Do Not Sell or Share My Personal Information',
          href: CONSENT_PREFERENCES_URL,
        },
      ]}
      nutritionGoals={nutritionGoals}
      accessTokens={accessTokens}
      authorDisplay={{
        settings: authorDisplay,
        saving: saveAuthorDisplayMutation.isPending,
        saveDisabled: !savedAuthorDisplay,
        error:
          authorDisplayError ??
          (authorDisplayLoadFailed
            ? i18n._({
                id: 'profile.authorDisplayLoadError',
                message:
                  'Could not load your author display settings: {error}',
                values: {error: errorMessage(authorDisplayLoadError)},
              })
            : null),
        onChange: setAuthorDisplay,
        onSave: () => {
          saveAuthorDisplayMutation.mutate();
        },
      }}
      showLess={{
        entries: showLessEntries,
        loading: showLessLoading,
        loadFailed: showLessLoadFailed,
        undoingId: undoShowLessMutation.isPending
          ? undoShowLessMutation.variables
          : null,
        error: showLessError,
        onUndo: sourceRecipeId => {
          undoShowLessMutation.mutate(sourceRecipeId);
        },
      }}
      hiddenRecipes={{
        entries: hiddenEntries.map(entry => ({
          recipeId: entry.recipeId,
          title: entry.title,
        })),
        loading: hiddenLoading,
        loadFailed: hiddenLoadFailed,
        loadFailedMessage: hiddenLoadFailed
          ? `Could not load your hidden recipes: ${errorMessage(hiddenLoadError)}. Reload the page to try again.`
          : undefined,
        unhidingId: unhideMutation.isPending
          ? unhideMutation.variables
          : null,
        error: hiddenError,
        onUnhide: recipeId => {
          unhideMutation.mutate(recipeId);
        },
      }}
      familySharing={{
        grants: familyGrants,
        loading: familyLoading,
        loadFailed: familyLoadFailed,
        loadError: familyLoadFailed
          ? `Could not load your family sharing designations: ${errorMessage(familyLoadError)}`
          : null,
        email: familyEmail,
        onEmailChange: next => {
          setFamilyEmail(next);
          // Editing the address after a failure clears the stale
          // mutation error (query-load errors stay separate).
          setFamilyError(null);
        },
        adding: addFamilyMutation.isPending,
        removingId: removeFamilyMutation.isPending
          ? removeFamilyMutation.variables
          : null,
        error: familyError,
        onAdd: () => {
          const nextEmail = familyEmail.trim();
          /* istanbul ignore else -- the DS FamilySharingView disables its Add button while the email is blank, so onAdd can never fire with an empty email through the UI; this guard is defensive only */
          if (nextEmail) {
            // A retry starts clean, mirroring the web host.
            setFamilyError(null);
            addFamilyMutation.mutate(nextEmail);
          }
        },
        onRemove: handleRemoveFamily,
      }}
      feedbackPreferenceSection={feedbackPreference}
    />
  );
};
