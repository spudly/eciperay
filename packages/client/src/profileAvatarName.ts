/**
 * The name the header profile Avatar renders for a signed-in user (#941):
 * @spudly/ui's Avatar derives its initials fallback (and accessible name)
 * from this name, so hosts pass the user's own name as the profile nav
 * item's `avatarName` — never the item's label ("Profile" → "PR").
 * Source order: the display name from /auth/me when set; otherwise a name
 * derived from the email local part ("stephen.sorensen@…"). Undefined when
 * neither source exists (signed-out / profile not loaded, no email).
 *
 * Multi-word names reduce to their initials — the first letter of each
 * word, joined with no space, capped at three characters (Stephen's review
 * on PR #946: a display name is too long to pass through as-is, so
 * "Stephen Sorensen" → "SS", which the Avatar renders unchanged). A
 * single-word name passes through capitalized, so the Avatar's own
 * two-letter fallback still applies ("Cook" → "CO").
 */
const initialsFor = (words: string[]): string =>
  words
    .map(word => word.charAt(0).toUpperCase())
    .join('')
    .slice(0, 3);

export const profileAvatarName = (
  user: {
    displayName?: string | null;
    email?: string | null;
  } | null | undefined,
): string | undefined => {
  const displayName = user?.displayName?.trim();
  if (displayName) {
    const words = displayName.split(/\s+/).filter(word => word.length > 0);
    if (words.length === 1) {
      return words[0];
    }
    if (words.length > 1) {
      return initialsFor(words);
    }
  }
  const localPart = user?.email?.trim().split('@')[0];
  if (!localPart) {
    return undefined;
  }
  const words = localPart
    .split(/[._\-+]+/)
    .filter(word => word.length > 0)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1));
  if (words.length === 0) {
    return undefined;
  }
  if (words.length === 1) {
    return words[0];
  }
  return initialsFor(words);
};
