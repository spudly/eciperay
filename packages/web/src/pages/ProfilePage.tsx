import type {
  AuthorDisplaySettings,
  BulkImportResult,
  RecipeExportBundle,
} from '@eciperay/types';
import {
  classifyRecipeImportFailure,
  errorMessage,
  queryKeys,
  useAccessTokensProps,
  useAnalytics,
  useAuth,
} from '@eciperay/client';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import type {I18n} from '@lingui/core';
import {useLingui} from '@lingui/react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';

import {ProfilePage as ProfilePageView} from '@spudly/ui';
import type {ProfilePageFamilySharing} from '@spudly/ui';

import {useProfileFeedbackPreferenceProps} from '../components/profile/ProfileFeedbackPreferenceSection.js';
import {useProfileNutritionGoalsProps} from '../components/profile/ProfileNutritionGoalsSection.js';
import {buildSubscriptionData} from '../components/profile/subscriptionData.js';
import {downloadAccountExportBundle} from '../lib/downloadAccountExport.js';
import {downloadRecipeExportBundle} from '../lib/downloadRecipeExport.js';
import {eciperay} from '../lib/api.js';
import {signOut} from '../lib/authSessionLifecycle.js';

const parseImportFile = async (
  file: File,
  i18n: I18n,
): Promise<RecipeExportBundle> => {
  const text = await file.text();
  const parsed = JSON.parse(text) as RecipeExportBundle | null;
  if (
    !parsed ||
    !Array.isArray(parsed.recipes) ||
    parsed.recipes.length === 0
  ) {
    throw new Error(
      i18n._({
        id: 'profile.importFileError',
        message: 'File must contain a non-empty recipes array',
      }),
    );
  }
  return parsed;
};

const formatImportSummary = (i18n: I18n, result: BulkImportResult) => {
  const parts = [
    i18n._({
      id: 'profile.importSummary',
      message: 'Imported {count} recipe(s) — ready when you are.',
      values: {count: result.created.length},
    }),
  ];
  if (result.errors.length > 0) {
    parts.push(
      i18n._({
        id: 'profile.importFailed',
        message: '{count} failed.',
        values: {count: result.errors.length},
      }),
    );
  }
  return parts.join(' ');
};

const formatAccountError = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

type FamilyGrant = ProfilePageFamilySharing['grants'][number];

const grantLabel = (grant: FamilyGrant): string =>
  grant.recipientDisplayName
    ? `${grant.recipientDisplayName} (${grant.recipientEmail})`
    : grant.recipientEmail;

// Bounded reconciliation after checkout or a portal return. The
// entitlement endpoint reads subscription state that Paddle webhooks
// update separately, so the first fetch after arriving on /profile
// (checkout completion redirects here) — or the single focus refetch
// after returning from the portal tab — can beat the webhook and cache
// the old plan/status. Nothing else would fetch again while the page
// stays open: the 30s staleTime is not a polling interval, and
// refetchOnWindowFocus only fires on another focus event. So for 30s
// after mount, and for 30s after each window focus, refetch on a
// backoff; after that window the section settles and fetches normally.
const RECONCILE_OFFSETS_MS = [3000, 8000, 15_000, 30_000];

export const ProfilePage = () => {
  const {i18n} = useLingui();
  const {session} = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const analytics = useAnalytics();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<string | null>(null);

  const handleSignOut = async () => {
    // signOut (the web lifecycle binding) guarantees the persisted session
    // is gone even when the Supabase logout call itself fails (#711) —
    // a bare supabase.auth.signOut() leaves it in localStorage on its
    // error path, and the next load restores it.
    await signOut();
    void navigate('/login');
  };

  // --- Subscription (the page's `subscription` data prop) ---

  const [portalError, setPortalError] = useState<string | null>(null);
  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  // Mounting starts a cycle: arriving here from /pay's
  // checkout.completed redirect is a mount.
  const [reconcileCycleStartedAt, setReconcileCycleStartedAt] =
    useState<number>(() => Date.now());

  // Key the cache by the authenticated user: the QueryClient is shared for
  // the life of the tab, so an unscoped key would leak the previous
  // account's plan/status across an account switch. 'anonymous' is only a
  // placeholder until the session resolves — the key changes (and the
  // query refetches) as soon as the real user id arrives.
  const userId = session?.user.id ?? 'anonymous';
  const entitlementQuery = useQuery({
    queryKey: queryKeys.entitlement(userId),
    queryFn: () => eciperay.account.getEntitlement(),
    // Always refetch on focus, ignoring the app-wide 30s staleTime:
    // returning from the billing portal is the moment the plan/status
    // is most likely to have just changed, and a still-fresh cache
    // entry would otherwise keep showing the old plan/renewal text
    // until some unrelated refetch happened.
    refetchOnWindowFocus: 'always',
  });

  // Returning from the portal tab is a window focus on this tab:
  // restart the reconciliation cycle so a webhook that lands after
  // the immediate focus refetch is still picked up without the user
  // having to focus again or reload.
  useEffect(() => {
    const onFocus = () => {
      setReconcileCycleStartedAt(Date.now());
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  useEffect(() => {
    const entitlementKey = queryKeys.entitlement(userId);
    const timers = RECONCILE_OFFSETS_MS.map(offset =>
      setTimeout(() => {
        void queryClient.refetchQueries({queryKey: entitlementKey});
      }, offset),
    );
    return () => {
      for (const timer of timers) {
        clearTimeout(timer);
      }
    };
  }, [reconcileCycleStartedAt, queryClient, userId]);

  // "Check again": ask the server to reconcile with Paddle directly —
  // the self-heal for a webhook delivery that never landed. The server
  // answers with the freshly resolved entitlement, which becomes the
  // cached value. The initiating user id travels as the mutation
  // variable: React Query invokes callbacks with the LATEST options,
  // so closing over the rendered userId would write the response
  // into the NEW account's cache entry if the session switched
  // accounts while the POST was in flight — displaying one account's
  // plan (and Paddle customer id) under another. The variable is
  // fixed at mutate() time, so cancellation and the cache write stay
  // scoped to the account that started the refresh.
  const refreshMutation = useMutation({
    mutationFn: (_initiatingUserId: string) =>
      eciperay.account.refreshEntitlement(),
    onSuccess: async (data, initiatingUserId) => {
      setRefreshError(null);
      // Cancel any in-flight entitlement fetch first: a timer/focus
      // refetch that started before the refresh could otherwise resolve
      // afterwards and overwrite the refreshed entitlement with its
      // older snapshot.
      await queryClient.cancelQueries({
        queryKey: queryKeys.entitlement(initiatingUserId),
      });
      queryClient.setQueryData(queryKeys.entitlement(initiatingUserId), data);
    },
    onError: mutationError => {
      setRefreshError(errorMessage(mutationError));
    },
  });

  const handleRefresh = () => {
    setRefreshError(null);
    refreshMutation.mutate(userId);
  };

  // The "Checking…" hint tracks real work only — an entitlement fetch or
  // the explicit refresh — never a blind timer, so it cannot look stuck
  // for 30s on every mount/focus while nothing is actually being checked.
  const isReconciling =
    entitlementQuery.isFetching || refreshMutation.isPending;

  const portalMutation = useMutation({
    mutationFn: () => eciperay.billing.createPortalLink(),
  });

  const handleManage = () => {
    setPortalError(null);
    setPortalUrl(null);
    // Open the tab synchronously, inside the click's user activation:
    // waiting for the portal-link request first lets the activation
    // expire, and the browser then blocks the tab as a popup.
    const portalWindow = window.open('', '_blank');
    // Drive the tab from the mutateAsync promise, not per-call mutate
    // callbacks: React Query only invokes those while the component is
    // still subscribed, so leaving /profile mid-request would skip them
    // and strand the pre-opened tab blank. The promise handlers close
    // over the local tab handle and run even after unmount; the
    // setState calls below are no-ops once unmounted, which is fine —
    // only the tab handling has to survive navigation.
    void portalMutation
      .mutateAsync()
      .then(({url}) => {
        if (portalWindow && !portalWindow.closed) {
          portalWindow.opener = null;
          portalWindow.location.href = url;
        } else {
          // The pre-opened tab was blocked or closed — fall back to a
          // clickable link so the click still has a visible result.
          setPortalUrl(url);
        }
      })
      .catch((mutationError: unknown) => {
        portalWindow?.close();
        setPortalError(errorMessage(mutationError));
      });
  };

  const subscription = buildSubscriptionData(
    {
      entitlement: entitlementQuery.data ?? null,
      isLoading: entitlementQuery.isLoading,
      isOpeningPortal: portalMutation.isPending,
      onManage: handleManage,
      portalUrl,
      isReconciling,
      onRefresh: handleRefresh,
      isRefreshing: refreshMutation.isPending,
      error:
        portalError ??
        refreshError ??
        (entitlementQuery.error ? errorMessage(entitlementQuery.error) : null),
    },
    i18n,
  );

  // --- Account data (the page's `accountData` data prop) ---

  const [exportingAccount, setExportingAccount] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  const handleExportAccount = async () => {
    setExportingAccount(true);
    setAccountError(null);
    try {
      const bundle = await eciperay.account.exportData();
      downloadAccountExportBundle(bundle);
    } catch (error) {
      setAccountError(
        formatAccountError(
          error,
          i18n._({
            id: 'profile.exportAccountError',
            message: 'Account export failed',
          }),
        ),
      );
    } finally {
      setExportingAccount(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      i18n._({
        id: 'profile.deleteAccountConfirm',
        message:
          'Delete your account and all associated data? This cannot be undone.',
      }),
    );
    if (!confirmed) {
      return;
    }
    setDeletingAccount(true);
    setAccountError(null);
    try {
      await eciperay.account.deleteAccount();
      await signOut();
      void navigate('/login');
    } catch (error) {
      setAccountError(
        formatAccountError(
          error,
          i18n._({
            id: 'profile.deleteAccountError',
            message: 'Account deletion failed',
          }),
        ),
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  // --- Transfer recipes (the page's `transfer` data prop) ---

  // The export picker's state: the host filters the recipe list by the
  // search text, holds the selection, and runs the export — the picker
  // view-model the transfer data prop carries.
  const [exportSearch, setExportSearch] = useState('');
  const [selectedExportIds, setSelectedExportIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [exporting, setExporting] = useState(false);

  const {data: exportRecipes = [], isLoading: exportRecipesLoading} = useQuery({
    queryKey: ['recipes', 'export-all'],
    queryFn: () => eciperay.recipes.listAll(),
  });

  const filteredExportRecipes = useMemo(
    () =>
      exportRecipes.filter(recipe =>
        recipe.title.toLowerCase().includes(exportSearch.toLowerCase()),
      ),
    [exportRecipes, exportSearch],
  );

  const filteredExportIds = useMemo(
    () => filteredExportRecipes.map(recipe => recipe.id),
    [filteredExportRecipes],
  );

  const exportItems = useMemo(
    () =>
      filteredExportRecipes.map(recipe => ({
        id: recipe.id,
        label: recipe.title,
      })),
    [filteredExportRecipes],
  );

  const handleExportRecipes = async () => {
    setExporting(true);
    setTransferError(null);
    try {
      const bundle = await eciperay.recipes.exportRecipes([
        ...selectedExportIds,
      ]);
      downloadRecipeExportBundle(bundle);
    } catch (error) {
      setTransferError(
        error instanceof Error
          ? error.message
          : i18n._({
              id: 'profile.exportRecipesError',
              message: 'Export failed',
            }),
      );
    } finally {
      setExporting(false);
    }
  };

  const handleImportFile = async (file: File) => {
    setImporting(true);
    setTransferError(null);
    setImportSummary(null);
    try {
      const bundle = await parseImportFile(file, i18n);
      const result = await eciperay.import.importBulk(bundle);
      for (const recipe of result.created) {
        analytics.track('recipe_imported', {
          recipe_id: recipe.id,
          source: 'bulk',
        });
      }
      await queryClient.invalidateQueries({queryKey: queryKeys.recipeLists()});
      setImportSummary(formatImportSummary(i18n, result));
      if (result.errors.length > 0) {
        // Per-recipe server rejections in a bulk result are import
        // failures (#1341): one event for the attempt, classified as
        // validation — the server rejected those recipes' content.
        analytics.track('recipe_import_failed', {
          source: 'bulk',
          failure_kind: 'validation_error',
        });
        const details = result.errors
          .map(error => `${error.title}: ${error.message}`)
          .join('; ');
        setTransferError(details);
      }
    } catch (error) {
      analytics.track('recipe_import_failed', {
        source: 'bulk',
        failure_kind: classifyRecipeImportFailure(error),
      });
      setTransferError(
        error instanceof Error
          ? error.message
          : i18n._({id: 'profile.importError', message: 'Import failed'}),
      );
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // --- Author display (the page's `authorDisplay` data prop, #666) ---
  // Author display on public recipes (#411): the owner chooses the
  // name shown as the author of their published recipes — and whether
  // it is shown at all. The name also feeds the Recipe JSON-LD
  // `author`. DS ProfilePage renders the section itself from this
  // data prop (#873); the host keeps the query, the form state as a
  // whole, and the save mutation.
  const [authorSettings, setAuthorSettings] =
    useState<AuthorDisplaySettings>({
      displayName: '',
      showOnPublicRecipes: true,
    });
  const [authorSaveError, setAuthorSaveError] = useState<string | null>(null);

  const {
    data: savedAuthorSettings,
    isError: authorLoadFailed,
    error: authorLoadError,
  } = useQuery({
    queryKey: queryKeys.authorDisplay(userId),
    queryFn: () => eciperay.account.getAuthorDisplay(),
  });

  useEffect(() => {
    if (savedAuthorSettings) {
      setAuthorSettings(savedAuthorSettings);
    }
  }, [savedAuthorSettings]);

  const saveAuthorMutation = useMutation({
    mutationFn: () => eciperay.account.putAuthorDisplay(authorSettings),
    onSuccess: data => {
      setAuthorSettings(data);
      setAuthorSaveError(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.authorDisplay(userId),
      });
      // Prefix invalidations: cached discovery lists (any filter set)
      // and public recipe details carry the old author name otherwise.
      void queryClient.invalidateQueries({queryKey: ['publicRecipeDiscovery']});
      void queryClient.invalidateQueries({queryKey: ['publicRecipe']});
    },
    onError: error => {
      setAuthorSaveError(errorMessage(error));
    },
  });

  // --- Show less like this (the page's `showLess` data prop, #666) ---
  // The review/reset surface for the soft negative signal (#623):
  // each entry is a source recipe the user asked to see less of; Undo
  // removes the entry and restores the ranking of similar recipes.
  const [showLessError, setShowLessError] = useState<string | null>(null);

  const {
    data: showLessEntries = [],
    isLoading: showLessLoading,
    isError: showLessLoadFailed,
    error: showLessLoadError,
  } = useQuery({
    queryKey: queryKeys.showLess(userId),
    queryFn: () => eciperay.discovery.listShowLess(),
  });

  const undoShowLessMutation = useMutation({
    mutationFn: (sourceRecipeId: string) =>
      eciperay.discovery.undoShowLess(sourceRecipeId),
    onSuccess: () => {
      setShowLessError(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.showLess(userId),
      });
      // The undo restores similar recipes' ranking in discovery.
      void queryClient.invalidateQueries({queryKey: ['publicRecipeDiscovery']});
    },
    onError: error => {
      setShowLessError(errorMessage(error));
    },
  });

  // --- Hidden recipes (the page's `hiddenRecipes` data prop, #794 R1) ---
  // The reversal surface for a hard hide (#622): each entry is a
  // recipe the user hid with "Not interested"; Unhide removes the
  // entry and restores the recipe to discovery.
  const [hiddenError, setHiddenError] = useState<string | null>(null);

  const {
    data: hiddenEntries = [],
    isLoading: hiddenLoading,
    isError: hiddenLoadFailed,
    error: hiddenLoadError,
  } = useQuery({
    queryKey: queryKeys.hiddenRecipes(userId),
    queryFn: () => eciperay.discovery.listHidden(),
  });

  const unhideMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.discovery.unhide(recipeId),
    onSuccess: () => {
      setHiddenError(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.hiddenRecipes(userId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.savedRecipes(userId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.discoveryFeed(userId),
      });
      // The unhide restores the recipe to discovery surfaces.
      void queryClient.invalidateQueries({queryKey: ['publicRecipeDiscovery']});
    },
    onError: error => {
      setHiddenError(errorMessage(error));
    },
  });

  // --- Family sharing (the page's `familySharing` data prop, #666) ---
  // The owner designates another Eciperay account by email (#617);
  // while the designation stands, that person automatically sees the
  // owner's whole recipe library. Removing a designation ends that
  // access immediately (per-recipe grants are unaffected).
  const [familyEmail, setFamilyEmail] = useState('');
  const [familyError, setFamilyError] = useState<string | null>(null);

  const {
    data: familyGrants = [],
    isLoading: familyLoading,
    isError: familyLoadFailed,
    error: familyLoadError,
  } = useQuery({
    queryKey: queryKeys.familySharing(userId),
    queryFn: () => eciperay.account.listFamilySharing(),
  });

  const invalidateFamily = () =>
    queryClient.invalidateQueries({
      queryKey: queryKeys.familySharing(userId),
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

  const handleAddFamily = () => {
    const nextEmail = familyEmail.trim();
    /* c8 ignore next -- the DS view disables Add while the email is empty or whitespace, so onAdd cannot fire with an empty trimmed email */
    if (nextEmail) {
      // A retry starts clean: the previous attempt's error must not
      // sit over the new request (it returns via onError if it fails).
      setFamilyError(null);
      addFamilyMutation.mutate(nextEmail);
    }
  };

  const handleFamilyEmailChange = (next: string) => {
    setFamilyEmail(next);
    // Editing the address after a failure clears the stale error.
    setFamilyError(null);
  };

  const handleRemoveFamily = (grant: FamilyGrant) => {
    const confirmed = window.confirm(
      `Remove family sharing for ${grantLabel(grant)}? They will no longer see your private recipes unless a recipe was shared with them individually.`,
    );
    if (confirmed) {
      // Same retry rule as Add: the new request starts clean.
      setFamilyError(null);
      removeFamilyMutation.mutate(grant.recipientUserId);
    }
  };

  const nutritionGoals = useProfileNutritionGoalsProps();
  const accessTokens = useAccessTokensProps(eciperay);
  const feedbackPreference = useProfileFeedbackPreferenceProps();

  return (
    <>
      <ProfilePageView
        email={session?.user.email ?? null}
        onSignOut={() => {
          void handleSignOut();
        }}
        subscription={subscription}
        nutritionGoals={nutritionGoals}
        accessTokens={accessTokens}
        showLess={{
          entries: showLessEntries,
          loading: showLessLoading,
          loadFailed: showLessLoadFailed,
          loadFailedMessage: showLessLoadFailed
            ? `Could not load your show-less list: ${errorMessage(showLessLoadError)}. Reload the page to try again.`
            : undefined,
          /* c8 ignore next 3 -- a pending undo always carries the source recipe id passed to mutate, so the ?? null fallback cannot occur */
          undoingId: undoShowLessMutation.isPending
            ? (undoShowLessMutation.variables ?? null)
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
          /* c8 ignore next 3 -- a pending unhide always carries the recipe id passed to mutate, so the ?? null fallback cannot occur */
          unhidingId: unhideMutation.isPending
            ? (unhideMutation.variables ?? null)
            : null,
          error: hiddenError,
          onUnhide: recipeId => {
            unhideMutation.mutate(recipeId);
          },
        }}
        authorDisplay={{
          settings: authorSettings,
          onChange: setAuthorSettings,
          saving: saveAuthorMutation.isPending,
          saveDisabled: !savedAuthorSettings,
          error:
            authorSaveError ??
            (authorLoadFailed
              ? `Could not load your author display settings: ${errorMessage(authorLoadError)}. Reload the page to try again.`
              : null),
          onSave: () => {
            saveAuthorMutation.mutate();
          },
        }}
        familySharing={{
          grants: familyGrants,
          loading: familyLoading,
          loadFailed: familyLoadFailed,
          loadError: familyLoadFailed
            ? `Could not load your family sharing designations: ${errorMessage(familyLoadError)}. Reload the page to try again.`
            : null,
          email: familyEmail,
          onEmailChange: handleFamilyEmailChange,
          adding: addFamilyMutation.isPending,
          /* c8 ignore next 3 -- a pending removal always carries the recipient id passed to mutate, so the ?? null fallback cannot occur */
          removingId: removeFamilyMutation.isPending
            ? (removeFamilyMutation.variables ?? null)
            : null,
          error: familyError,
          onAdd: handleAddFamily,
          onRemove: handleRemoveFamily,
        }}
        feedbackPreferenceSection={feedbackPreference}
        transfer={{
          hint: i18n._({
            id: 'profile.transferHint',
            message:
              'Pick the recipes to export as JSON, then import them wherever you need them — tags come along.',
          }),
          exportPicker: {
            search: exportSearch,
            onSearchChange: setExportSearch,
            searchPlaceholder: i18n._({
              id: 'profile.exportSearchPlaceholder',
              message: 'Search recipes to export…',
            }),
            items: exportItems,
            selectedIds: [...selectedExportIds],
            onToggle: id => {
              setSelectedExportIds(previous => {
                const next = new Set(previous);
                if (next.has(id)) {
                  next.delete(id);
                } else {
                  next.add(id);
                }
                return next;
              });
            },
            onSelectAll: () => {
              setSelectedExportIds(previous => {
                const next = new Set(previous);
                for (const id of filteredExportIds) {
                  next.add(id);
                }
                return next;
              });
            },
            onClearSelection: () => {
              setSelectedExportIds(previous => {
                const next = new Set(previous);
                for (const id of filteredExportIds) {
                  next.delete(id);
                }
                return next;
              });
            },
            disabled: importing,
            loading: exportRecipesLoading,
            emptyMessage: i18n._({
              id: 'profile.exportEmptyMessage',
              message: 'No recipes match that search.',
            }),
            exporting,
            onExport: () => {
              void handleExportRecipes();
            },
            exportLabel: i18n._({
              id: 'profile.exportLabel',
              message: 'Export selected ({count})',
              values: {count: selectedExportIds.size},
            }),
          },
          onImportPress: () => {
            fileInputRef.current?.click();
          },
          importPending: importing,
          importSummary,
          error: transferError,
        }}
        accountData={{
          description: i18n._({
            id: 'profile.accountDataDescription',
            message:
              'Take a copy of your profile, recipes, share grants, ratings, and comments with you — or permanently delete your account.',
          }),
          onExportData: () => {
            void handleExportAccount();
          },
          exportPending: exportingAccount,
          exportPendingLabel: i18n._({
            id: 'profile.exportDataPending',
            message: 'Preparing export…',
          }),
          onDeleteAccount: () => {
            void handleDeleteAccount();
          },
          deletePending: deletingAccount,
          deletePendingLabel: i18n._({
            id: 'profile.deleteAccountPending',
            message: 'Deleting account…',
          }),
          error: accountError,
        }}
        legalLinks={[
          {label: 'Privacy Policy', href: '/privacy'},
          {label: 'Terms of Service', href: '/terms'},
          {
            label: 'Do Not Sell or Share My Personal Information',
            href: '/privacy/consent',
          },
        ]}
      />
      {/* Hidden via the `hidden` attribute (the UA stylesheet's
          display: none) — the no-inline-style pattern for host file
          inputs (#815); the page's import action clicks it open. */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={event => {
          const file = event.target.files?.[0];
          if (file) {
            void handleImportFile(file);
          }
        }}
      />
    </>
  );
};
