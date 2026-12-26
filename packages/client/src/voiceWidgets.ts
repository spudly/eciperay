import type {Voice} from '@spudly/ui/voice/Voice';

import {voiceWidgetRecipes} from './voiceWidgetRecipes.js';

export const voiceWidgets: Pick<Voice, 'common' | 'commentItem' | 'ratingsCard' | 'backLink' | 'prevNextNav' | 'bulkSelectToolbar' | 'accessTokensPanel' | 'accountDataView' | 'feedbackPreferenceView' | 'authorDisplayView' | 'familySharingView' | 'recipeImageView' | 'recipeIngredientListView' | 'recipeIngredientRowView' | 'recipeInstructionListView' | 'recipeInstructionRowView' | 'recipeTipsEditorView' | 'recipePendingImageView' | 'recipeImageCropView' | 'recipeIngredientLinksView' | 'recipeIngredientLinkingView' | 'recipeTipRowView' | 'recipeReferencePickerView'> = {
  common: {
    cancelLabel: 'Cancel',
    saveLabel: 'Save',
    deleteLabel: 'Delete',
    editLabel: 'Edit',
    closeLabel: 'Close',
    retryLabel: 'Retry',
    loadingLabel: 'Loading',
  },
  commentItem: {
    editLabel: 'Edit',
    saveLabel: 'Save',
    cancelLabel: 'Cancel',
    deleteLabel: 'Delete',
  },
  ratingsCard: {
    communityRatingLabel: 'Community rating',
    noCommunityRatingsLabel: 'No community ratings yet',
    yourRatingLabel: 'Your rating',
    staleCommunityRatingHint:
      'Some community ratings were left on earlier recipe versions and count at half weight in the average.',
    staleViewerRatingHint:
      'Your rating was left on an earlier version of the recipe. Tap a star to update it for the current version.',
  },
  backLink: {label: 'Back'},
  prevNextNav: {backLabel: 'Back', nextLabel: 'Next'},
  bulkSelectToolbar: {
    selectAllLabel: 'Select all',
    clearSelectionLabel: 'Clear selection',
    searchPlaceholder: 'Search\u2026',
    selectedLabel: (count: number) => `${count} selected`,
  },
  ...voiceWidgetRecipes,
  accessTokensPanel: {
    title: 'API access tokens',
    infoText:
      'Personal access tokens let apps and scripts use the Eciperay API — including the MCP server — without signing in each time. Treat them like passwords.',
    createdSecretTitle: "Copy your new token now — you won't see it again.",
    createdSecretHint: 'Long-press the token to copy it.',
    doneLabel: 'Done',
    tokenNameLabel: 'Token name',
    tokenNamePlaceholder: 'e.g. Claude Desktop',
    createLabel: 'Create token',
    emptyMessage:
      'No tokens yet — create one when an app or script needs API access.',
  },
  accountDataView: {
    title: 'Your data',
    description:
      'Download a copy of your recipes and account data, or delete your account.',
    exportLabel: 'Download my data',
    exportPendingLabel: 'Preparing\u2026',
    deleteLabel: 'Delete account',
    deletePendingLabel: 'Deleting\u2026',
  },
  feedbackPreferenceView: {
    title: 'Preferences',
    shortcutLabel: 'Show feedback shortcut',
    shortcutDescription:
      'Adds a floating shortcut for sending feedback from anywhere in the app.',
    consentPromptText:
      'Share anonymous usage analytics to help improve the app? You can change this any time.',
    acceptLabel: 'Accept',
    declineLabel: 'Decline',
    withdrawLabel: 'Withdraw consent',
    choicesHintBefore: 'Manage your choice at any time on the ',
    choicesLinkLabel: 'privacy choices page',
  },
  authorDisplayView: {
    title: 'Author name on public recipes',
    displayNameLabel: 'Display name',
    displayNamePlaceholder: 'Your name as recipe author',
    hint: 'This name will be displayed on published recipes as their author.',
    showNameLabel: 'Show my name as the author on my published recipes',
    saveLabel: 'Save author display',
  },
  familySharingView: {
    title: 'Family sharing',
    description:
      'Designate another Eciperay user and they will automatically see all of your recipes — including private ones and any you add later — in their Shared With Me list. They can view and clone recipes, but not edit yours. Removing a person ends that access right away.',
    emailLabel: 'Email address',
    emailPlaceholder: 'family@example.com',
    addLabel: 'Add family sharing',
    addingLabel: 'Adding\u2026',
    loadingLabel: 'Loading family sharing\u2026',
    emptyMessage: 'You have not designated anyone for family sharing yet.',
    removeLabel: 'Remove',
    removingLabel: 'Removing\u2026',
    addedLabel: (date: string) => `Added ${date}`,
    removeLabelFor: (grantLabel: string) =>
      `Remove family sharing for ${grantLabel}`,
  },
};
