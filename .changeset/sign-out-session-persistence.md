---
'@eciperay/web': patch
---

Fix sign-out leaving the session behind (#711): ProfilePage now signs out through the web auth lifecycle binding, which force-clears the persisted session when the Supabase logout call fails — gotrue returns that error without removing the stored session, so the next page load silently signed the user back in. The live sign-out spec now also waits for the signed-out state (the /login navigation and the persisted session key being gone) before re-navigating to an authenticated route, instead of racing the in-flight sign-out.
