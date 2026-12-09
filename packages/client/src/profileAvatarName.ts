/**
 * The name the header profile Avatar renders (#941): hosts pass the
 * user's own name as `avatarName`, never the nav label ("Profile").
 * Source: display name from /auth/me, else the email local part.
 * Undefined when neither yields a word. Every source reduces the same
 * way: first letter of each word, joined, capped at three characters
 * ("Stephen Sorensen" -> "SS", "Stephen" -> "S").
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
