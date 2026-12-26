/* eslint-disable max-lines -- barrel re-exports for the shared client package */
export {scaleQuantity} from './scaleQuantity.js';
export {reorderListItem, reorderRowsByKey} from './reorderList.js';
export {createFormRowKey} from './createFormRowKey.js';
export {
  createComponentReferenceRow,
  ensureIngredientRowKeys,
  ensureInstructionRowKeys,
  filterComponentRecipeCandidates,
  type ComponentRecipeCandidate,
  type FormIngredientRow,
  type FormInstructionRow,
  type RecipeFormInitial,
  toRecipeInputIngredients,
  toRecipeInputInstructions,
} from './recipeFormRows.js';
export {
  componentScaleFactor,
  expandRecipeIngredients,
  expansionIsPartial,
  formatComponentReferenceLine,
  formatScaleMultiplierLabel,
  formatScaledIngredientLine,
  isActiveScaleMultiplier,
  MAX_COMPONENT_EXPANSION_DEPTH,
  RECIPE_SCALE_MULTIPLIERS,
  type ComponentIngredientLike,
  type ComponentProvenance,
  type ComponentRecipeLike,
  type ComponentRecipeResolver,
  type ComponentUnavailableLine,
  type ExpandedComponentLine,
  type ExpandedIngredientLine,
  type RecipeScaleMultiplier,
  servingsForMultiplier,
  resolveRecipeServings,
  scaleFactorFromServings,
  sortIngredientsByInstructionUse,
  sortIngredientsByOrder,
} from './recipeScaling.js';
export {
  buildCookingModeSteps,
  type CookingModeStep,
  type CookingModeStepHeadings,
  type CookingModeStepIngredients,
} from './cookingModeSteps.js';
export {errorMessage} from './errorMessage.js';
export {
  AUTH_EMAIL_ERROR_MESSAGE,
  authEmailSchema,
  validateAuthEmail,
} from './authEmail.js';
export {PLAN_LABELS, apiTokensPowerNotice} from './billingCopy.js';
export {
  buildPrintBodyHtml,
  buildPrintHtml,
  type PrintRecipeSource,
} from './buildPrintHtml.js';
export {
  recipeDetailToInput,
  recipeVersionDetailToInput,
} from './recipeDetailToInput.js';
export {
  formatIngredientNutritionSuffix,
  toRecipeDetailIngredients,
  toRecipeDetailInstructions,
  type RecipeDetailIngredientViewModel,
  type RecipeDetailInstructionViewModel,
} from './recipeDetailViewModels.js';
export {
  applyIngredientLinkProposal,
  formIngredientLinkId,
  ingredientRowIdForKey,
  orderedIngredientReferences,
  sortFormIngredientsByInstructionUse,
  toggleIngredientReference,
  unreferencedFormIngredients,
  withInstructionReferences,
  withoutIngredientReference,
  type IngredientLinkProposal,
  type ResolvedCollectiveLink,
} from './ingredientLinking.js';
export {
  applyLinkProposalWithRepairs,
  repairSignalsFromFormRows,
} from './ingredientLinkingRepairs.js';
export {
  formatResolvedCollectiveDisplay,
  formatRewordedStepDisplay,
  resolvedCollectiveDisplays,
  type ResolvedCollectiveDisplay,
  type RewordedStepProposal,
} from './resolvedCollectives.js';
export {
  computeRecipeWarnings,
  computeUnreferencedIngredientWarnings,
  hasRecipeWarnings,
  RECIPE_WARNING_INDICATOR,
  type RecipeWarning,
  type UnmentionedIngredientWarning,
} from './recipeWarnings.js';
export {
  canEditActiveRecipeMetadata,
  canEditDraftVersion,
} from './recipeEditActions.js';
export {
  buildRecipeCanonicalUrl,
  buildRecipePath,
  recipeSlugFor,
  slugifyRecipeTitle,
  type RecipeUrlSource,
} from './recipeUrl.js';
export {
  buildRecipePermalink,
  buildRecipeShareUrl,
  isPublishedVisibility,
  recipeVisibilityDescriptions,
  recipeVisibilityLabels,
  requiresPublishingConsent,
} from './recipeVisibility.js';
export {
  buildDiscoverItemListJsonLd,
  buildRecipeJsonLd,
  buildRecipeMetaDescription,
  buildRecipePageTitle,
  buildRecipeSocialMeta,
  formatSchemaDuration,
  formatTotalTimeLabel,
  recipeCategoryLabel,
  RECIPE_SEO_SITE_NAME,
  type RecipeCommunityRating,
  type RecipeSocialMeta,
} from './recipeSeo.js';
export {
  buildAuthenticatedPageHead,
  buildCanonicalUrl,
  buildPageTitle,
  buildPublicPageHead,
  buildPublicRecipeHead,
  buildStaticPageHead,
  DEFAULT_WEB_BASE_URL,
  SEO_SITE_NAME,
  STATIC_PUBLIC_PAGES,
  type PageHeadConfig,
  type PageOpenGraph,
  type PageRobotsDirective,
  type PageTwitterCard,
  type StaticPublicPage,
} from './pageHead.js';
export {publicRecipeToRecipeDetail} from './publicRecipe.js';
export {
  createApiClient,
  type ApiClient,
  type ApiError,
} from './createApiClient.js';
export {createSupabaseClient} from './createSupabaseClient.js';
export {
  AUTH_DEEP_LINK_CALLBACK_PATH,
  AUTH_DEEP_LINK_HOST,
  AUTH_DEEP_LINK_REDIRECT_URL,
  AUTH_DEEP_LINK_SCHEME,
  createSessionFromAuthDeepLink,
  isAuthDeepLinkUrl,
} from './authDeepLink.js';
export {
  validateRecipeImageContent,
  validateRecipeImageFile,
} from './validateRecipeImageFile.js';
export {
  decodeBase64ToBytes,
  RECIPE_IMAGES_BUCKET,
  recipeImageStoragePath,
  type RecipeImageUploadTarget,
  uploadRecipeImage,
  uploadRecipeImageBytes,
  uploadRecipeImageFromBase64,
} from './uploadRecipeImage.js';
export {
  clampImageWidth,
  IMAGE_RESIZER_PATH,
  resizedImageUrl,
  resizedRecipeImageUrl,
} from './resizedImageUrl.js';
export {
  stripImageCacheKey,
  withImageCacheKey,
} from './recipeImageCacheKey.js';
export {DEFAULT_LOADING_DELAY_MS, useDelayedTrue} from './useDelayedTrue.js';
export type {
  ForgotPasswordViewProps,
  ResetPasswordViewProps,
  SignInViewProps,
  SignUpViewProps,
} from './ui/authComponents.js';
export type {
  AuthScreenLayoutProps,
  DestructiveButtonProps,
  EmptyMessageProps,
  ErrorTextProps,
  FormScreenLayoutProps,
  InfoBannerProps,
  ListLoadingFooterProps,
  MultilineFieldProps,
  OptionCardProps,
  PageTitleProps,
  PrimaryButtonProps,
  ScreenContainerProps,
  ScreenScrollProps,
  SearchFieldProps,
  SecondaryButtonProps,
  TextFieldProps,
  TextLinkButtonProps,
} from './ui/layoutComponents.js';
export type {
  BulkSelectToolbarProps,
  CheckboxSelectItem,
  CheckboxSelectListProps,
  TabBarProps,
  TabBarTab,
  ToggleChipGroupProps,
  ToggleChipOption,
} from './ui/selectionComponents.js';
export type {
  CheckboxFieldProps,
  ColorPickerFieldProps,
  FixedActionBannerAction,
  FixedActionBannerProps,
  NumberStepperProps,
  PrevNextNavProps,
  ProgressDotsProps,
  RadioOption,
  RadioOptionGroupProps,
  SectionCardProps,
  StarRatingInputProps,
  StatBadgeProps,
  StatBadgeRowProps,
  StatusBadgeProps,
  TagPillProps,
} from './ui/formComponents.js';
export type {
  AccessTokensViewProps,
  AddRecipeMenuOption,
  AddRecipeMenuViewProps,
  EditRecipeViewProps,
  EditVersionViewProps,
  FeedbackViewProps,
  HomeViewProps,
  ImportImageViewProps,
  ImportReviewViewProps,
  ImportTextViewProps,
  ImportUrlViewProps,
  ManualEntryViewProps,
  ProfileViewProps,
  RecipeListFilterControls,
  RecipesListViewProps,
  SharedWithMeViewProps,
  SubscriptionViewProps,
  TagsViewProps,
} from './ui/viewComponents.js';
export {useRecipeListFilters} from './useRecipeListFilters.js';
export {recipeSearchHelp} from './searchHelpContent.js';
export {useAccessTokensProps} from './useAccessTokensProps.js';
export {
  useRecipeSharingProps,
  type RecipeSharingPlatform,
} from './useRecipeSharingProps.js';
export {
  useRecipeCommentsProps,
  type UseRecipeCommentsPropsOptions,
} from './useRecipeCommentsProps.js';
export {
  useDeleteRecipe,
  type UseDeleteRecipeOptions,
} from './useDeleteRecipe.js';
export {
  useDiscoveryCardActions,
  type DiscoveryActionItem,
  type DiscoveryCardActionData,
  type DiscoveryCardActionLabels,
} from './useDiscoveryCardActions.js';
export type {
  RecipeCommentsViewComment,
  RecipeCommentsViewProps,
  RecipeSharingConsentSpan,
  RecipeSharingOption,
  RecipeSharingViewProps,
} from './ui/recipeDetailViewComponents.js';
export {toRecipeDetailPageCommentsProps} from './recipeCommentsPropsBuilders.js';
export {parseRecipeListFilterValues} from './useFilterFieldState.js';
export type {RecipeListFilterValues} from './useFilterFieldState.js';
export {demoRecipeListFilters} from './demoRecipeListFilters.js';
export type {RecipeListFilters, RecipeListParams} from './recipesListUrl.js';
export {
  AuthProvider,
  createAuthSessionRejectedError,
  isAuthSessionRejectedError,
  useAuth,
} from './AuthProvider.js';
export {
  SupabaseClientProvider,
  useSupabaseClient,
} from './SupabaseClientProvider.js';
export {
  AddRecipeMenuPage,
  type AddRecipeMenuPageOption,
  type AddRecipeMenuPageProps,
} from './AddRecipeMenuPage.js';
export {
  AdminDataQualityPage,
  type AdminDataQualityPageProps,
  type AdminDataQualityProvenance,
  type AdminDataQualityRow,
  type AdminDataQualityWarning,
} from './AdminDataQualityPage.js';
export {
  AdminDataQualityNutritionMatchesSection,
  type AdminDataQualityNutritionCandidate,
  type AdminDataQualityNutritionMatch,
} from './AdminDataQualityNutritionMatches.js';
export {
  AdminUsersPage,
  type AdminUsersPageProps,
  type AdminUsersRole,
  type AdminUsersUser,
} from './AdminUsersPage.js';
export {
  AiSessionPage,
  type AiSessionPageConfig,
  type AiSessionPageProps,
  type AiSessionPageSession,
} from './AiSessionPage.js';
export {
  ConsentPreferencesPage,
  type ConsentPreferencesPageProps,
} from './ConsentPreferencesPage.js';
export {
  AppShellPage,
  type AppShellPageAction,
  type AppShellPageConsentBanner,
  type AppShellPageContextualHeader,
  type AppShellPageFeedbackBubble,
  type AppShellPageInstallBanner,
  type AppShellPageNavItem,
  type AppShellPageNavItemKind,
  type AppShellPageProps,
  type AppShellPageRootHeader,
  type AppShellPageRootHeaderToggle,
  type AppShellPageSearch,
  type AppShellPageTabBar,
  type AppShellPageTabBarPresentation,
  type AppShellPageTabBarTab,
  type AppShellPageTabBarTabType,
} from './AppShellPage.js';
export {
  EditRecipePage,
  type EditRecipePageProps,
} from './EditRecipePage.js';
export {
  FeedbackPage,
  type FeedbackPageProps,
} from './FeedbackPage.js';
export {
  HomePage,
  type HomePageCookLogForm,
  type HomePageCookLogFormValues,
  type HomePageProps,
  type HomePageRecipe,
} from './HomePage.js';
export {
  LegalDocumentPage,
  type LegalDocumentBlock,
  type LegalDocumentLink,
  type LegalDocumentPageProps,
  type LegalDocumentSection,
  type LegalDocumentSpan,
} from './LegalDocumentPage.js';
export {
  ImportTextPage,
  type ImportTextPageProps,
} from './ImportTextPage.js';
export {
  ImportUrlPage,
  type ImportUrlPageProps,
} from './ImportUrlPage.js';
export {
  ImportReviewPage,
  type ImportReviewPageProps,
  type ImportReviewProvenanceOption,
} from './ImportReviewPage.js';
export {
  ImportImagePage,
  type ImportImagePageProps,
} from './ImportImagePage.js';
export {
  EditVersionPage,
  type EditVersionPageProps,
} from './EditVersionPage.js';
export {
  ManualEntryPage,
  type ManualEntryPageProps,
} from './ManualEntryPage.js';
export {
  LandingPage,
  type LandingPageConsentBanner,
  type LandingPageCta,
  type LandingPageFeature,
  type LandingPageInstallBanner,
  type LandingPageProps,
} from './LandingPage.js';
export {
  TagsPage,
  type TagsPageOperationResult,
  type TagsPageProps,
  type TagsPageTag,
} from './TagsPage.js';
export {
  CookingModePage,
  type CookingModePageCookLogForm,
  type CookingModePageCookLogFormValues,
  type CookingModePageIngredients,
  type CookingModePageProps,
  type CookingModePageStep,
} from './CookingModePage.js';
export {
  MealCookingModePage,
  type MealCookingModePageErrorProps,
  type MealCookingModePageIngredients,
  type MealCookingModePageProps,
  type MealCookingModePageReadyProps,
  type MealCookingModePageStep,
} from './MealCookingModePage.js';
export {
  MealPlanFormPage,
  type MealPlanFormPageEntryOption,
  type MealPlanFormPageProps,
} from './MealPlanFormPage.js';
export {
  RecipeDetailPage,
  type RecipeDetailPageAttribution,
  type RecipeDetailPageComments,
  type RecipeDetailPageConfirmation,
  type RecipeDetailPageCookLog,
  type RecipeDetailPageCookLogForm,
  type RecipeDetailPageCookLogFormValues,
  type RecipeDetailPageGuestOverviewProps,
  type RecipeDetailPageGuestReadyProps,
  type RecipeDetailPageHistoryProps,
  type RecipeDetailPageIngredient,
  type RecipeDetailPageIngredientsProps,
  type RecipeDetailPageInstruction,
  type RecipeDetailPageInstructionsProps,
  type RecipeDetailPageLifecycle,
  type RecipeDetailPageNutritionFact,
  type RecipeDetailPageNutritionFactKind,
  type RecipeDetailPageNutritionProps,
  type RecipeDetailPageOverviewProps,
  type RecipeDetailPageProps,
  type RecipeDetailPageRatings,
  type RecipeDetailPageReadyProps,
  type RecipeDetailPageSharing,
  type RecipeDetailPageSharingConsentSpan,
  type RecipeDetailPageSubstitution,
  type RecipeDetailPageTag,
  type RecipeDetailPageVersionHistoryEntry,
  type RecipeDetailPageVersionHistoryProps,
  type RecipeDetailPageWarnings,
} from './RecipeDetailPage.js';
export {
  RecipesPage,
  type RecipeBrowseModeLabels,
  type RecipeBrowseModeValue,
  type RecipesPageCookLogForm,
  type RecipesPageCookLogFormValues,
  type RecipesPageDiscoveryItem,
  type RecipesPageIngredientPicker,
  type RecipesPageItem,
  type RecipesPageOwnSection,
  type RecipesPageProps,
  type RecipesPageSearchProps,
} from './RecipesPage.js';
export {
  PayPage,
  type PayPageProps,
  type PayPageStatus,
} from './PayPage.js';
export {
  MealPlanDetailPage,
  type MealPlanDetailPageDay,
  type MealPlanDetailPageEntry,
  type MealPlanDetailPageMonthView,
  type MealPlanDetailPageMoveTrigger,
  type MealPlanDetailPageNutritionGoals,
  type MealPlanDetailPagePicker,
  type MealPlanDetailPagePickerOption,
  type MealPlanDetailPageProps,
  type MealPlanDetailPageUndoNotice,
  type MealPlanDetailPageWeekView,
  type MealPlanDetailPageWeeklyTotals,
} from './MealPlanDetailPage.js';
export {
  RecipeFormPage,
  type RecipeFormPageField,
  type RecipeFormPageOption,
  type RecipeFormPageProps,
} from './RecipeFormPage.js';
export {
  MealsHubPage,
  type MealPlansPageItem,
  type MealsHubPageMeal,
  type MealsHubPageProps,
  type MealsHubPageTab,
} from './MealsHubPage.js';
export {
  MealFormPage,
  type MealFormPageProps,
  type MealFormPageRecipeOption,
} from './MealFormPage.js';
export {
  RouteErrorPage,
  type RouteErrorPageProps,
  type RouteErrorPageVariant,
} from './RouteErrorPage.js';
export {
  ShoppingListPage,
  type ShoppingListPageLine,
  type ShoppingListPageProps,
} from './ShoppingListPage.js';
export {
  AdminPage,
  type AdminPageProps,
  type AdminPageSection,
} from './AdminPage.js';
export {
  UnifiedLandingPage,
  type UnifiedLandingPageConsentBanner,
  type UnifiedLandingPageCta,
  type UnifiedLandingPageFeature,
  type UnifiedLandingPageFeatureComparison,
  type UnifiedLandingPageFeatureExample,
  type UnifiedLandingPageFeatureImageSide,
  type UnifiedLandingPageInstallBanner,
  type UnifiedLandingPageMealPlan,
  type UnifiedLandingPageMealPlanEntry,
  type UnifiedLandingPageProps,
  type UnifiedLandingPageRecipeRailItem,
} from './UnifiedLandingPage.js';
export {
  MealDetailPage,
  type MealDetailPageMember,
  type MealDetailPageProps,
} from './MealDetailPage.js';
export type {AuthSessionRejectedError} from './AuthProvider.js';
export {
  createAuthSessionLifecycle,
  createClearStoredSession,
  supabaseAuthStorageKeys,
  type AuthSessionLifecycle,
  type AuthSessionLifecycleBindings,
  type AuthSessionStorage,
  type AuthSessionSupabase,
  type ClearStoredSession,
} from './authSessionLifecycle.js';
export {isNetworkError} from './authSessionErrors.js';
export {AnalyticsErrorBoundaryProvider} from './AnalyticsErrorBoundary.js';
export {AnalyticsProvider, useAnalytics} from './AnalyticsProvider.js';
export {
  createAnalytics,
  createNoopAnalyticsAdapter,
  type AnalyticsAdapter,
  type AnalyticsClient,
  type AnalyticsContext,
  type FeatureFlagValue,
  type LogLevel,
} from './createAnalytics.js';
export {
  castPostHogProperties,
  createPostHogAdapter,
  createPosthogLog,
  DEFAULT_POSTHOG_HOST,
  type PostHogAdapterBindings,
  type PostHogLogger,
  type PostHogProperties,
} from './posthogAdapter.js';
export {
  useExperimentVariant,
  useFeatureFlag,
  useFeatureFlagEnabled,
} from './useFeatureFlag.js';
export {
  useAnalyticsLogger,
  type AnalyticsLogger,
} from './useAnalyticsLogger.js';
export {
  RECIPE_IMPORT_FAILURE_KINDS,
  type AnalyticsEventName,
  type AnalyticsEventProperties,
  type AnalyticsPlatform,
  type RecipeCreateSource,
  type RecipeImportFailureKind,
  type RecipeImportSource,
} from './analyticsEvents.js';
export {classifyRecipeImportFailure} from './recipeImportFailure.js';
export {identifyAnalyticsUser} from './identifyAnalyticsUser.js';
export {
  ANALYTICS_CONSENT_STORAGE_KEY,
  clearAnalyticsConsent,
  notifyAnalyticsConsentListeners,
  readAnalyticsConsent,
  subscribeAnalyticsConsent,
  writeAnalyticsConsent,
  type AnalyticsConsentListener,
  type AnalyticsConsentStatus,
} from './analyticsConsent.js';
export {
  FEEDBACK_SHORTCUT_STORAGE_KEY,
  readFeedbackShortcutEnabled,
  writeFeedbackShortcutEnabled,
  type FeedbackShortcutStorage,
} from './feedbackPreference.js';
export {
  readShoppingListCheckedKeys,
  shoppingListCheckedStorageKey,
  writeShoppingListCheckedKeys,
} from './shoppingListChecked.js';
export {
  FeedbackPreferenceContextProvider,
  FeedbackPreferenceProvider,
  useFeedbackShortcutEnabled,
} from './FeedbackPreferenceContext.js';
export {
  submitUserFeedback,
  validateUserFeedbackMessage,
  validateUserFeedbackReplyEmail,
  USER_FEEDBACK_MESSAGE_MAX_LENGTH,
  USER_FEEDBACK_MESSAGE_MIN_LENGTH,
  type SubmitUserFeedbackInput,
} from './submitUserFeedback.js';
export {
  isSensitiveAnalyticsPropertyKey,
  sanitizeAnalyticsProperties,
  sanitizePostHogEventProperties,
} from './sanitizeAnalyticsProperties.js';
export {queryKeys} from './queryKeys.js';
export {profileAvatarName} from './profileAvatarName.js';
export {
  formatCommunityRatingLabel,
  STALE_COMMENT_HINT,
  STALE_COMMUNITY_RATING_HINT,
  STALE_VIEWER_RATING_HINT,
} from './recipeEngagement.js';
export {
  recipeAttribution,
  resolveRecipeBylineAuthor,
} from './recipeAttribution.js';
export {
  GENERATED_RECIPE_IMAGE_ASPECT_RATIO,
  GENERATED_RECIPE_IMAGE_HEIGHT,
  GENERATED_RECIPE_IMAGE_WIDTH,
  isRecipeImagePending,
  RECIPE_IMAGE_GENERATION_WINDOW_MS,
  RECIPE_IMAGE_POLL_INTERVAL_MS,
  recipeImageGenerationDeadline,
  recipeImageRefetchInterval,
  useRecipeImagePending,
  type RecipeImagePollCandidate,
} from './recipeImagePolling.js';
export {
  IMPORT_REVIEW_PROVENANCE_OPTIONS,
  initialImportReviewProvenance,
  isSameProvenance,
  isServerDerivedProvenance,
  resolveImportReviewProvenance,
  type ImportReviewProvenanceSelection,
} from './importReviewProvenance.js';
export {
  formatCondensedNutritionParts,
  formatDiscoveryListMeta,
  formatDisplayRatingLabel,
  formatRecipeListMeta,
  formatRecipeListSubtitle,
  formatSatietyLabel,
  formatServingsLabel,
  formatYieldLabel,
  formatServingsOverviewLabel,
  getDisplayRating,
} from './recipeListDisplay.js';
export {
  netCarbsG,
  nutritionFacts,
  nutritionProvenanceNote,
  nutritionTabRows,
  type NutritionFact,
  type NutritionFactKind,
  type NutritionFacts,
  type NutritionTabRow,
} from './nutritionTabRows.js';
export {
  buildMealInputFromForm,
  buildWeeklyTotalsBand,
  buildMealPlanInputFromForm,
  defaultNutritionGoals,
  formatSimpleNutrition,
  mealIngredientsToForm,
  mealPlanEntryKey,
  parseMealPlanEntryKey,
  type MealFormIngredient,
} from './mealUiHelpers.js';
export {
  buildMealPlanFormEntryOptions,
  buildMealPlanFormEntryOptionsFromDetail,
  mealPlanEntryToggleResult,
  mealPlanFormDraftFromDetail,
  type MealPlanEditRecipeOption,
  type MealPlanFormDraft,
} from './mealPlanFormHelpers.js';
export {
  applyMealPlanEdit,
  applyMealPlanEntryEdit,
  buildMealInputFromDetail,
  buildMealInputWithAddedRecipe,
  buildMealInputWithMemberServings,
  buildMealInputWithoutMember,
  buildMealPlanInputFromDetail,
  isConflictError,
  mealPlanEntryClientKey,
  saveMealEdit,
  saveMealPlanEdit,
  type MealPlanEntryEdit,
} from './mealPlanInlineEdits.js';
export {
  buildMealInputsForMemberMove,
  buildWrappedMealInput,
  mealPlanDayDropId,
  mealPlanEntryDragId,
  mealPlanEntryEditForDragIds,
  mealPlanEntryEditForDrop,
  mealPlanMealDropId,
  mealPlanMemberDragId,
  parseMealPlanDropId,
  parseMealPlanEntryDragId,
  parseMealPlanMemberDragId,
  type MealPlanDropTarget,
  type MealPlanWrappedMember,
} from './mealPlanDrag.js';
export {
  mealPlanDragOutcomeForDragIds,
  type MealPlanDragOutcome,
} from './mealPlanDragOutcome.js';
export {
  captureMealPlanDragUndo,
  saveMealPlanDragUndo,
} from './mealPlanDragUndo.js';
export {
  captureMealPlanUndo,
  saveMealPlanUndo,
  type MealPlanUndo,
} from './mealPlanUndo.js';
export {useMealPlanEditForm} from './useMealPlanEditForm.js';
export {
  homeTodaysMealPlanQueryOptions,
  mealPlanCoversDay,
  selectMealPlanForDay,
  type HomeTodaysMealPlan,
} from './homeMealPlan.js';
export {
  buildMealPlanDayTotals,
  buildMealPlanWeekView,
  groupMealPlanEntriesByDay,
  mealPlanDayLabel,
  type MealPlanDayGroup,
} from './mealPlanWeek.js';
export {
  buildMealPlanMonthView,
  mealPlanMonthForDay,
  mealPlanMonthLabel,
  shiftMealPlanMonth,
  type MealPlanMonthRef,
} from './mealPlanMonth.js';
export {
  DEBOUNCED_VALUE_DELAY_MS,
  useDebouncedValue,
} from './useDebouncedValue.js';
export type {
  MealCookingModeViewProps,
  MealDetailViewProps,
  MealFormRecipeOption,
  MealFormViewProps,
  MealPlanDetailViewProps,
  MealPlanFormEntryOption,
  MealPlanFormViewProps,
  MealsHubTab,
  MealsHubViewProps,
  NutritionGoalProgressViewProps,
  NutritionGoalsFormViewProps,
  ShoppingListViewProps,
} from './ui/mealViewComponents.js';
export {
  discoveryFeedInfiniteQueryOptions,
  getRecipeListNextPageParam,
  homeRecipeRailQueryOptions,
  homeRecentlyViewedRecipesQueryOptions,
  publicRecipeDiscoveryInfiniteQueryOptions,
  RECIPE_FORM_SEARCH_LIMIT,
  RECIPE_LIST_PAGE_SIZE,
  recipeFormSearchQueryOptions,
  recipeListInfiniteQueryOptions,
  sharedWithMeInfiniteQueryOptions,
} from './recipeListQuery.js';
export {
  getRecentRecipeIds,
  recordRecipeView,
  RECIPE_VIEW_HISTORY_KEY,
  RECIPE_VIEW_HISTORY_MAX,
  removeRecipeView,
  type RecipeViewHistoryStorage,
} from './recipeViewHistory.js';
export {
  clampCropRect,
  defaultCropRect,
  MIN_CROP_SIZE,
  moveCropRect,
  RECIPE_CROP_ASPECT,
  resizeCropRect,
  type CropRect,
} from './recipeImageCrop.js';
export {invalidateRecipeQueries} from './invalidateRecipeQueries.js';
export {createRecipesApi} from './recipesApi.js';
export {
  groupRecipesByFirstLetter,
  groupRecipesByTag,
  parseRecipeBrowseMode,
  recipeBrowseModeFromPageValue,
  recipeBrowseModeToPageValue,
  RECIPE_BROWSE_MODES,
  type RecipeBrowseMode,
  type RecipeBrowseSection,
  type RecipesPageBrowseModeValue,
} from './browseModes.js';
export {
  createImportApi,
  DUPLICATE_RECIPE_ERROR_CODE,
  isDuplicateRecipeError,
  type ImportOptions,
} from './importApi.js';
export {createAuthApi} from './authApi.js';
export {createAccountApi} from './accountApi.js';
export {createMealsApi} from './mealsApi.js';
export {createMealPlansApi} from './mealPlansApi.js';
export {createTagsApi} from './tagsApi.js';
export {
  createAiApi,
  type LinkIngredientsInput,
  type LinkIngredientsResult,
  type LinkRepairs,
  type LinkRepairSignal,
} from './aiApi.js';
export {createVersionsApi, type TweakWithAiResult} from './versionsApi.js';
export {createCookLogsApi} from './cookLogsApi.js';
export {createDiscoveryApi} from './discoveryApi.js';
export type {DiscoveryPageParams} from './discoveryApi.js';
export {
  appendDeckItems,
  DECK_DISINTEREST_DWELL_MS,
  DECK_INTEREST_DWELL_MS,
  deckSignalInput,
  deckSignalKind,
  removeDeckItem,
} from './discoveryDeck.js';
export {createTweakAiApi} from './tweakAiApi.js';
export {createCreateAiApi} from './createAiApi.js';
export {
  compareVersionToParent,
  formatParentListSummary,
  parentListSummaryParts,
  type ParentListSummaryParts,
  formatParentScalarHint,
  formatParentTagNames,
  parentIngredientsInput,
  parentInstructionsInput,
  parentTagIds,
  revertVersionScalar,
  type VersionDiff,
  type VersionScalarField,
} from './compareVersionToParent.js';
export {
  parseProposedRecipe,
  recipePreviewViewData,
  sortedPreviewIngredients,
  sortedPreviewInstructions,
  type RecipePreviewViewData,
} from './recipeInputPreview.js';
export {truncateChangeSummary} from './truncateChangeSummary.js';
export {
  createEciperayClient,
  type EciperayClient,
} from './createEciperayClient.js';
export {
  LEGAL_CONTACT_EMAIL,
  LEGAL_OPERATOR_NAME,
  ANDROID_PLAY_STORE_URL,
  IOS_APP_STORE_URL,
  MOBILE_APP_INSTALL_URL,
  CONSENT_PREFERENCES_URL,
  PRIVACY_POLICY_URL,
  TERMS_OF_SERVICE_URL,
  WEB_APP_BASE_URL,
} from './legalUrls.js';
export {
  getPrimaryMobileAppStoreUrl,
  isMobileAppInstallDismissed,
  isMobileUserAgent,
  isMobileWebBrowser,
  isStandaloneWebApp,
  MOBILE_APP_INSTALL_DISMISSAL_KEY,
  MOBILE_APP_INSTALL_DISMISSAL_MS,
  MOBILE_WEB_INSTALL_BANNER_MESSAGE,
  readMobileAppInstallDismissedUntil,
  shouldShowMobileAppInstallPrompt,
  writeMobileAppInstallDismissal,
} from './mobileWebInstall.js';
export {
  DISCOVER_EMPTY_MESSAGE,
  DISCOVER_ERROR_MESSAGE,
  DISCOVER_NO_RATINGS_LABEL,
  DISCOVER_SEARCH_PLACEHOLDER,
  DISCOVER_TITLE,
} from './discoverCopy.js';
export {
  LANDING_DISCOVER_CTA,
  LANDING_FEATURES,
  LANDING_HERO_SUBTITLE,
  LANDING_HERO_TITLE,
  LANDING_MOBILE_APP_CTA,
  LANDING_SIGNUP_CTA,
} from './landingCopy.js';
export {
  UNIFIED_LANDING_FEATURES,
  UNIFIED_LANDING_FEATURES_TITLE,
  UNIFIED_LANDING_RAIL_EMPTY_MESSAGE,
  UNIFIED_LANDING_RAIL_TITLE,
  UNIFIED_LANDING_SIGN_IN_CTA,
  UNIFIED_LANDING_TODAYS_MEAL_PLAN_TITLE,
  type UnifiedLandingFeature,
  type UnifiedLandingFeatureComparison,
  type UnifiedLandingFeatureExample,
} from './unifiedLandingCopy.js';
export {
  HOME_RECENT_RECIPE_COUNT,
  HOME_RECIPE_RAIL_COUNT,
  SAVE_RECIPE_COPY_LABEL,
  SHARED_WITH_ME_EMPTY_BODY,
  SHARED_WITH_ME_EMPTY_MESSAGE,
  SHARED_WITH_ME_EMPTY_TITLE,
} from './homeCopy.js';
export {
  createShowcaseAiSessionFlowApi,
  makeRecipeDetail,
  makeRecipeVersionSummary,
  showcaseAiSessionConfig,
  VERSION_ID,
} from './dev/showcaseFixtures.js';
export {type ShowcaseFrameProps} from './dev/showcaseComponent.js';
export {SUPPORTED_LOCALES, DEFAULT_LOCALE, resolveLocale, type SupportedLocale} from './locale.js';
export {eciperayVoice} from './voice.js';
export {createI18n, recipeCountLabel, type I18nCatalogs} from './i18n.js';
export {mergeVersionIntoRecipe} from './mergeVersionIntoRecipe.js';
export {TAG_COLOR_OPTIONS, TAG_COLOR_NAME_OPTIONS} from './tagColors.js';
export {eciperayTamaguiConfig} from './tamaguiConfig.js';
