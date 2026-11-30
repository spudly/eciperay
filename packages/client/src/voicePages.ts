import type {Voice} from '@spudly/ui';

export const voicePages: Pick<Voice, 'consentPreferencesPage' | 'routeErrorPage' | 'payPage' | 'addRecipeMenuPage' | 'manualEntryPage' | 'legalDocumentPage' | 'autocompletePicker' | 'alert' | 'fixedActionBanner' | 'checkboxSelectList' | 'selectField' | 'colorPickerField' | 'starRatingInput' | 'removableField' | 'stepOverlay' | 'secretRevealPanel' | 'recipeOverviewPanel' | 'recipeIngredientsPanel' | 'nutritionPanel'> = {
  consentPreferencesPage: {
    title: 'Privacy choices',
    description:
      'We use privacy-respecting analytics to understand which features are used and where the app can improve. You can accept or decline at any time, and change your mind whenever you like.',
    hint: 'Withdrawing consent removes your previous choice; you will be asked again the next time a feature needs it.',
    currentChoiceLabel: 'Your current choice: ',
    acceptedLabel: 'Accepted',
    declinedLabel: 'Declined',
    notSetLabel: 'Not set',
    acceptLabel: 'Accept',
    declineLabel: 'Decline',
    withdrawLabel: 'Withdraw',
  },
  routeErrorPage: {
    notFoundTitle: 'Page not found',
    notFoundMessage:
      "We couldn't find that page. It may have been moved or the link may be broken.",
    errorTitle: 'Something went wrong',
    errorMessage:
      'An unexpected error occurred. Try reloading the page, or head back home.',
    homeLabel: 'Go to the home page',
  },
  payPage: {
    title: 'Complete your purchase',
    needsTransactionTitle: 'Checkout',
    unconfiguredBody:
      "Checkout isn't configured yet, so there's nothing to pay for here.",
    needsTransactionBody:
      'This page completes a purchase started somewhere else \u2014 it needs the checkout link from that purchase to open a payment window.',
    openingLabel: 'Opening the secure payment window',
    openingMessage: 'Opening the secure payment window\u2026',
    closedBody: 'The payment window was closed before the purchase finished.',
    errorBody:
      "The payment window couldn't be opened. Check your connection and try again.",
    homeLabel: 'Go to home',
    reopenLabel: 'Reopen checkout',
    retryLabel: 'Try again',
  },
  addRecipeMenuPage: {title: 'Add Recipe'},
  manualEntryPage: {heading: 'Manual Entry'},
  legalDocumentPage: {
    lastUpdatedLabel: (lastUpdated: string) => `Last updated: ${lastUpdated}`,
  },
  autocompletePicker: {
    searchPlaceholder: 'Search\u2026',
    searchLabel: 'Search',
    searchingLabel: 'Searching',
    noResultsMessage: 'No results found.',
    resultsAvailableLabel: (count: number) =>
      `${count} ${count === 1 ? 'result' : 'results'} available`,
    removeLabel: 'Remove',
    removeItemLabel: (itemLabel: string) => `Remove ${itemLabel}`,
  },
  alert: {dismissLabel: 'Dismiss'},
  fixedActionBanner: {dismissLabel: 'Dismiss'},
  checkboxSelectList: {emptyMessage: 'No items found.'},
  selectField: {
    placeholder: 'Select\u2026',
    selectOptionLabel: 'Select an option',
  },
  colorPickerField: {
    chooseColorLabel: 'Choose a color',
    selectColorLabel: (color: string) => `Select color ${color}`,
  },
  starRatingInput: {
    label: 'Star rating',
    ratedLabel: (value: number) => `Rated ${value} out of 5 stars`,
    rateLabel: (star: number) => `Rate ${star} out of 5 stars`,
  },
  removableField: {removeLabel: 'Remove'},
  stepOverlay: {doneLabel: 'Done'},
  secretRevealPanel: {
    title: 'Your secret',
    copyLabel: 'Copy',
    hint: "Copy it now — it won't be shown again.",
    dismissLabel: 'Dismiss',
  },
  recipeOverviewPanel: {
    servingsLabel: 'Servings',
    prepLabel: 'Prep',
    cookLabel: 'Cook',
  },
  recipeIngredientsPanel: {
    servingsLabel: 'Servings',
    scaleLabel: 'Scale',
    customScaleLabel: 'Custom',
    customScaleAccessibilityLabel: 'Custom scale',
    decreaseServingsLabel: 'Decrease Servings',
    increaseServingsLabel: 'Increase Servings',
    missingIngredientsHint:
      'Tap an ingredient to mark it missing and see substitutions below.',
    findingSubstitutionsLabel: 'Finding substitutions\u2026',
    substitutionsTitle: 'Substitutions',
  },
  nutritionPanel: {
    perServingLabel: 'Per Serving',
    refreshLabel: 'Refresh',
    refreshingLabel: 'Refreshing\u2026',
    estimateLabel: 'Estimate nutrition',
    unavailableLabel: 'Nutrition is not available yet.',
    titleLabel: 'Nutrition Facts',
    caloriesLabel: 'Calories',
    servingSizeLabel: 'Serving size',
    dailyValueHeaderLabel: '% Daily Value*',
    dailyValueFootnote:
      '* The % Daily Value (DV) tells you how much a nutrient in a serving of food contributes to a daily diet. 2,000 calories a day is used for general nutrition advice.',
    factLabels: {
      totalFat: 'Total Fat',
      saturatedFat: 'Saturated Fat',
      transFat: 'Trans Fat',
      cholesterol: 'Cholesterol',
      sodium: 'Sodium',
      totalCarbohydrate: 'Total Carbohydrate',
      dietaryFiber: 'Dietary Fiber',
      totalSugars: 'Total Sugars',
      addedSugars: 'Added Sugars',
      protein: 'Protein',
      netCarbs: 'Net Carbs',
      vitaminD: 'Vitamin D',
      calcium: 'Calcium',
      iron: 'Iron',
      potassium: 'Potassium',
    },
  },
};
