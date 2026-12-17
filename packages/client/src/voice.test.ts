import {eciperayVoice} from './voice.js';
import {voiceForms} from './voiceForms.js';
import {voiceWidgets} from './voiceWidgets.js';

describe('eciperayVoice', () => {
  it('fills the plain shared labels', () => {
    expect(eciperayVoice.common.cancelLabel).toBe('Cancel');
    expect(eciperayVoice.common.saveLabel).toBe('Save');
    expect(eciperayVoice.signInPage.heading).toBe('Welcome back');
    expect(eciperayVoice.ratingForm.title).toBe('How did it go?');
  });

  it('keeps error copy plain', () => {
    expect(eciperayVoice.routeErrorPage.errorTitle).toBe(
      'Something went wrong',
    );
    expect(eciperayVoice.routeErrorPage.notFoundTitle).toBe('Page not found');
  });

  it('formats the selection and row formatters', () => {
    expect(eciperayVoice.bulkSelectToolbar.selectedLabel(3)).toBe('3 selected');
    expect(eciperayVoice.recipeIngredientRowView.quantityLabel(2)).toBe(
      'Ingredient 2 quantity',
    );
    expect(eciperayVoice.recipeIngredientRowView.unitLabel(2)).toBe(
      'Ingredient 2 unit',
    );
    expect(eciperayVoice.recipeIngredientRowView.nameLabel(2)).toBe(
      'Ingredient 2 name',
    );
    expect(eciperayVoice.recipeIngredientRowView.removeIngredientLabel(2)).toBe(
      'Remove ingredient 2',
    );
    expect(eciperayVoice.recipeInstructionRowView.stepLabel(4)).toBe('Step 4');
    expect(eciperayVoice.recipeInstructionRowView.removeStepLabel(4)).toBe(
      'Remove step 4',
    );
  });

  it('formats the page and picker formatters', () => {
    expect(
      eciperayVoice.legalDocumentPage.lastUpdatedLabel('Nov 1, 2026'),
    ).toBe('Last updated: Nov 1, 2026');
    expect(eciperayVoice.autocompletePicker.resultsAvailableLabel(1)).toBe(
      '1 result available',
    );
    expect(eciperayVoice.autocompletePicker.resultsAvailableLabel(5)).toBe(
      '5 results available',
    );
    expect(eciperayVoice.autocompletePicker.removeItemLabel('Salt')).toBe(
      'Remove Salt',
    );
    expect(eciperayVoice.colorPickerField.selectColorLabel('Red')).toBe(
      'Select color Red',
    );
    expect(eciperayVoice.starRatingInput.ratedLabel(4)).toBe(
      'Rated 4 out of 5 stars',
    );
    expect(eciperayVoice.starRatingInput.rateLabel(5)).toBe(
      'Rate 5 out of 5 stars',
    );
  });

  it('formats the candidate list activation label (#1119)', () => {
    expect(eciperayVoice.candidateList.activateLabel).toBe('Activate');
    expect(
      eciperayVoice.candidateList.activateAccessibilityLabel('Tomato Soup'),
    ).toBe('Activate Tomato Soup');
  });

  it('formats the show-less undo label for a recipe title', () => {
    expect(voiceForms.showLessView.undoLabelFor('Tomato Soup')).toBe(
      'Undo show less for Tomato Soup',
    );
    expect(eciperayVoice.showLessView.undoLabelFor('Tomato Soup')).toBe(
      'Undo show less for Tomato Soup',
    );
  });

  it('formats the hidden-recipes unhide label for a recipe title', () => {
    expect(voiceForms.hiddenRecipesView.unhideLabelFor('Tomato Soup')).toBe(
      'Unhide Tomato Soup',
    );
    expect(eciperayVoice.hiddenRecipesView.unhideLabelFor('Tomato Soup')).toBe(
      'Unhide Tomato Soup',
    );
    expect(eciperayVoice.hiddenRecipesView.title).toBe('Hidden recipes');
  });

  it('formats the DS v17 heading, tips, and ingredient-link formatters', () => {
    expect(eciperayVoice.recipeIngredientRowView.headingLabel(2)).toBe(
      'Ingredient heading 2',
    );
    expect(eciperayVoice.recipeIngredientRowView.removeHeadingLabel(2)).toBe(
      'Remove ingredient heading 2',
    );
    expect(
      eciperayVoice.recipeIngredientRowView.referenceServingsLabel(2),
    ).toBe('Recipe reference 2 servings');
    expect(eciperayVoice.recipeIngredientRowView.removeReferenceLabel(2)).toBe(
      'Remove recipe reference 2',
    );
    expect(eciperayVoice.recipeInstructionRowView.headingLabel(3)).toBe(
      'Section heading 3',
    );
    expect(eciperayVoice.recipeInstructionRowView.titleLabel(3)).toBe(
      'Step 3 title',
    );
    expect(eciperayVoice.recipeInstructionRowView.removeHeadingLabel(3)).toBe(
      'Remove section heading 3',
    );
    expect(
      eciperayVoice.recipeIngredientLinksView.stepSummary(1, 'flour, eggs'),
    ).toBe('Step 1: flour, eggs');
    expect(
      eciperayVoice.recipeIngredientLinksView.unreferencedWarning('salt'),
    ).toBe(
      'Not linked to any step: salt. Link them so cook mode does not miss them.',
    );
    expect(eciperayVoice.recipeIngredientLinkingView.heading(2, 5)).toBe(
      'Step 2 of 5',
    );
    expect(eciperayVoice.recipeTipRowView.tipLabel(2)).toBe('Tip 2');
    expect(eciperayVoice.recipeTipRowView.removeTipLabel(2)).toBe(
      'Remove tip 2',
    );
  });

  it('formats the family sharing added and remove labels', () => {
    expect(voiceWidgets.familySharingView.addedLabel('Jan 2, 2026')).toBe(
      'Added Jan 2, 2026',
    );
    expect(
      voiceWidgets.familySharingView.removeLabelFor('Alex at alex@example.com'),
    ).toBe('Remove family sharing for Alex at alex@example.com');
    expect(eciperayVoice.familySharingView.addedLabel('Jan 2, 2026')).toBe(
      'Added Jan 2, 2026',
    );
    expect(eciperayVoice.familySharingView.removeLabelFor('Alex')).toBe(
      'Remove family sharing for Alex',
    );
  });
});
