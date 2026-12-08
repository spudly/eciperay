/**
 * The name the header profile Avatar renders for a signed-in user (#941):
 * @spudly/ui's Avatar derives its initials fallback (and accessible name)
 * from this name, so hosts pass the user's own name as the profile nav
 * item's `avatarName` — never the item's label ("Profile" → "PR").
 * Source order: the display name from /auth/me when set; otherwise a name
 * derived from the email local part ("stephen.sorensen@…" → "Stephen
 * Sorensen"; a single-word local part yields that word). Undefined when
 * neither source exists (signed-out / profile not loaded, no email).
 */
export const profileAvatarName = (
  user: {
    displayName?: string | null;
    email?: string | null;
  } | null | undefined,
): string | undefined => {
  const displayName = user?.displayName?.trim();
  if (displayName) {
    return displayName;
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
  return words.join(' ');
};
