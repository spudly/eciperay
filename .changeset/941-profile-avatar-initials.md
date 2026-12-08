---
'@eciperay/web': patch
---

The signed-in header's profile avatar now shows the user's own
initials instead of "PR" (#941). The web AppShell and the SSR shell
pass the signed-in user's name as the profile nav item's
`avatarName` — their display name from /auth/me when one is set,
otherwise a name derived from their account email — so a user named
Stephen Sorensen sees "SS", and a user with no display name sees
email-derived initials. The Avatar's accessible name is the user's
name; the profile link's accessible name remains "Profile".
