import type {Voice} from '@spudly/ui/voice/Voice';

// The recipe-form widget voices, split from voiceWidgets.ts so each
// file stays under the max-lines limit (the v17 voice surface made
// voiceWidgets outgrow it, #891).
export const voiceWidgetRecipes: Pick<Voice, 'recipeImageView' | 'recipeIngredientListView' | 'recipeIngredientRowView' | 'recipeInstructionListView' | 'recipeInstructionRowView' | 'recipeTipsEditorView' | 'recipePendingImageView' | 'recipeImageCropView' | 'recipeIngredientLinksView' | 'recipeIngredientLinkingView' | 'recipeTipRowView' | 'recipeReferencePickerView'> = {
  recipeImageView: {
    label: 'Recipe image',
    emptyMessage:
      "No photo yet — add one from your library, or I'll conjure one up",
    previewLabel: 'Recipe preview',
    browseLabel: 'Browse images',
    uploadingLabel: 'Uploading\u2026',
    takePhotoLabel: 'Take photo',
    generateLabel: 'Generate',
    generatingLabel: 'Generating\u2026',
    generateAccessibilityLabel: 'Generate image',
    removeLabel: 'Remove image',
  },
  recipeIngredientListView: {
    label: 'Ingredients',
    emptyMessage:
      'No ingredients yet — every great dish starts with a first one',
    addLabel: '+ Add',
    addIngredientLabel: 'Add ingredient',
    addHeadingLabel: '+ Add heading',
    addHeadingAccessibilityLabel: 'Add ingredient heading',
    addRecipeReferenceLabel: '+ Add recipe',
    addRecipeReferenceAccessibilityLabel: 'Add recipe reference',
  },
  recipeReferencePickerView: {
    searchPlaceholder: 'Search recipes\u2026',
    searchLabel: 'Search recipes',
    emptyMessage: 'No recipes match your search.',
  },
  recipeIngredientRowView: {
    quantityPlaceholder: 'Qty',
    unitPlaceholder: 'Unit',
    namePlaceholder: 'Name',
    quantityLabel: (position: number) => `Ingredient ${position} quantity`,
    unitLabel: (position: number) => `Ingredient ${position} unit`,
    nameLabel: (position: number) => `Ingredient ${position} name`,
    removeLabel: 'Remove',
    removeIngredientLabel: (position: number) =>
      `Remove ingredient ${position}`,
    headingLabel: (position: number) => `Ingredient heading ${position}`,
    headingPlaceholder: 'Group heading',
    removeHeadingLabel: (position: number) =>
      `Remove ingredient heading ${position}`,
    referenceServingsLabel: (position: number) =>
      `Recipe reference ${position} servings`,
    referenceServingsPlaceholder: 'Servings',
    removeReferenceLabel: (position: number) =>
      `Remove recipe reference ${position}`,
  },
  recipeInstructionListView: {
    label: 'Instructions',
    emptyMessage: 'No instructions yet',
    addLabel: '+ Add',
    addInstructionLabel: 'Add instruction',
    addHeadingLabel: '+ Add heading',
    addHeadingAccessibilityLabel: 'Add instruction heading',
  },
  recipeInstructionRowView: {
    stepLabel: (position: number) => `Step ${position}`,
    removeLabel: 'Remove',
    removeStepLabel: (position: number) => `Remove step ${position}`,
    headingLabel: (position: number) => `Section heading ${position}`,
    headingPlaceholder: 'Section heading',
    titleLabel: (position: number) => `Step ${position} title`,
    titlePlaceholder: 'Step title (optional)',
    removeHeadingLabel: (position: number) =>
      `Remove section heading ${position}`,
  },
  recipeTipsEditorView: {
    label: 'Tips',
    emptyMessage: 'No tips yet',
    addLabel: '+ Add',
    addTipLabel: 'Add tip',
  },
  recipePendingImageView: {
    title: 'Selected recipe image',
    previewLabel: 'Recipe preview',
    useLabel: 'Use image',
    cropLabel: 'Crop image',
    discardLabel: 'Discard',
    discardAccessibilityLabel: 'Discard selected image',
  },
  recipeImageCropView: {
    title: 'Crop recipe image',
    instructions:
      'Drag the box to move it, drag its corner to resize, or use the move and resize buttons.',
    imageLabel: 'Image to crop',
    cropAreaLabel: 'Crop area',
    resizeHandleLabel: 'Resize crop area handle',
    moveLeftLabel: 'Move left',
    moveLeftAccessibilityLabel: 'Move crop area left',
    moveRightLabel: 'Move right',
    moveRightAccessibilityLabel: 'Move crop area right',
    moveUpLabel: 'Move up',
    moveUpAccessibilityLabel: 'Move crop area up',
    moveDownLabel: 'Move down',
    moveDownAccessibilityLabel: 'Move crop area down',
    growLabel: 'Grow',
    growAccessibilityLabel: 'Grow crop area',
    shrinkLabel: 'Shrink',
    shrinkAccessibilityLabel: 'Shrink crop area',
    applyLabel: 'Apply crop',
    applyingLabel: 'Cropping\u2026',
    cancelLabel: 'Cancel crop',
  },
  recipeIngredientLinksView: {
    heading: 'Ingredient links',
    intro:
      'Link each step to the ingredients it uses so cook mode can show only what a step needs.',
    stepSummary: (position: number, names: string) =>
      `Step ${position}: ${names}`,
    stepNoneLabel: 'no ingredients linked',
    unreferencedWarning: (names: string) =>
      `Not linked to any step: ${names}. Link them so cook mode does not miss them.`,
    linkLabel: 'Link ingredients',
    suggestLabel: 'Suggest links',
    suggestingLabel: 'Suggesting links\u2026',
  },
  recipeIngredientLinkingView: {
    heading: (step: number, total: number) => `Step ${step} of ${total}`,
    noTextMessage: '(This step has no text yet)',
    prompt: 'Check the ingredients this step uses:',
    previousLabel: 'Previous step',
    nextLabel: 'Next step',
    doneLabel: 'Done',
  },
  recipeTipRowView: {
    placeholder: 'Tip',
    tipLabel: (position: number) => `Tip ${position}`,
    removeLabel: 'Remove',
    removeTipLabel: (position: number) => `Remove tip ${position}`,
  },
};
