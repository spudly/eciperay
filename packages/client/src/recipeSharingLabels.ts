import type {RecipeVisibility} from '@eciperay/types';
import type {I18n} from '@lingui/core';

const visibilityOptions: RecipeVisibility[] = ['private', 'unlisted', 'public'];

const buildVisibilityLabels = (
  i18n: I18n,
): Record<RecipeVisibility, string> => ({
  private: i18n._({
    id: 'recipeSharing.visibilityPrivateLabel',
    message: 'Private',
  }),
  unlisted: i18n._({
    id: 'recipeSharing.visibilityUnlistedLabel',
    message: 'Unlisted link',
  }),
  public: i18n._({
    id: 'recipeSharing.visibilityPublicLabel',
    message: 'Public',
  }),
});

const buildVisibilityDescriptions = (
  i18n: I18n,
): Record<RecipeVisibility, string> => ({
  private: i18n._({
    id: 'recipeSharing.visibilityPrivateDescription',
    message:
      "Just between you and your kitchen — only you can view this recipe, plus anyone you've already shared it with.",
  }),
  unlisted: i18n._({
    id: 'recipeSharing.visibilityUnlistedDescription',
    message: 'Anyone with the link can view it — no sign-in needed.',
  }),
  public: i18n._({
    id: 'recipeSharing.visibilityPublicDescription',
    message:
      "Out in the open — anyone can view it, and once it's past the idea stage, anyone can discover it and it may turn up in search results.",
  }),
});

export const buildVisibilityOptions = (
  i18n: I18n,
): {value: RecipeVisibility; label: string; description: string}[] => {
  const visibilityLabels = buildVisibilityLabels(i18n);
  const visibilityDescriptions = buildVisibilityDescriptions(i18n);
  return visibilityOptions.map(option => ({
    value: option,
    label: visibilityLabels[option],
    description: visibilityDescriptions[option],
  }));
};
