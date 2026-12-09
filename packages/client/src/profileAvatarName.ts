/**
 * The name the header profile Avatar renders for a signed-in user (#941):
 * @spudly/ui's Avatar derives its initials fallback (and accessible name)
 * from this name, so hosts pass the user's own name as the profile nav
 * item's `avatarName` — never the item's label ("Profile" → "PR").
 * Source order: the display name from /auth/me when set; otherwise the
 * email local part ("stephen.sorensen@…"). Undefined when neither source
 * yields a word (signed-out / profile not loaded, no email).
 *
 * Every source reduces the same way (Stephen's review on PR #946): the
 * first letter of each word, joined with no space, capped at three
 * characters — "Stephen Sorensen" → "SS", and a single word still goes
 * through the same process, so "Stephen" → "S".
 */
// Words in the lodash `words` sense: runs of letters/digits split on
// separators, whitespace, and case humps ("janeDoe-x" → jane/Doe/x).
const wordsFor = (value: string): string[] =>
  value.match(/[A-Z]+(?![a-z])|[A-Z][a-z]*|[a-z]+|\d+/g) ?? [];

const initialsFor = (value: string): string =>
  wordsFor(value)
    .map(word => word.charAt(0).toUpperCase())
    .join('')
    .slice(0, 3);

export const profileAvatarName = (
  user: {
    displayName?: string | null;
    email?: string | null;
  } | null | undefined,
): string | undefined => {
  const displayInitials = initialsFor(user?.displayName ?? '');
  if (displayInitials) {
    return displayInitials;
  }
  const localPart = user?.email?.trim().split('@')[0] ?? '';
  return initialsFor(localPart) || undefined;
};
