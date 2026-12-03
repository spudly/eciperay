---
'@eciperay/app': minor
---

iOS system share target (#749 tranche 2): Eciperay now appears in the
iOS share sheet for text, web URLs/webpages, and images
(expo-share-intent, with a native ShareExtension target, the
group.com.eciperay app group shared between the app and the
extension, and matching config-plugin activation rules so future
prebuilds keep them). Shared content is classified and routed to the
existing import screens with the payload pre-loaded, exactly as on
Android: an image attachment goes to Import from Image (the first
image is read and imported, with the usual duplicate warning flow),
a bare URL goes to Import from URL, and any other text goes to
Import from Text. A share received while signed out is held in
memory and routed to its import screen as soon as the user signs in.
