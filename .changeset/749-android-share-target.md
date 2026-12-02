---
'@eciperay/app': minor
---

Android system share target (#749 tranche 1): Eciperay now appears in
the Android share sheet for text and images (expo-share-intent, with
ACTION_SEND / ACTION_SEND_MULTIPLE intent filters on MainActivity and
the matching config-plugin entry so future prebuilds keep them).
Shared content is classified and routed to the existing import
screens with the payload pre-loaded: an image attachment goes to
Import from Image (the first image is read and imported, with the
usual duplicate warning flow), a bare URL goes to Import from URL,
and any other text goes to Import from Text. A share received while
signed out is held in memory and routed to its import screen as soon
as the user signs in. iOS sharing is a later tranche.
