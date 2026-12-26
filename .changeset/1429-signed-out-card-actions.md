---
"@eciperay/client": patch
"@eciperay/web": patch
---

Show the discovery overlay toggle actions on signed-out web browse tiles (#1429): `useDiscoveryCardActions` now accepts an `onSignedOutAction` callback — with it, the same Save / Not interested / Show less like this / Follow actions render in their unpressed signed-out state, no viewer lists are loaded, and every press calls the callback instead of firing a mutation. The web public Recipes host passes it, routing a guest press to `/login` (mirroring the recipe-detail slim-bar favorite, #881), so guests see the actions and sign in only at the moment they use one (#794). Signed-in behavior is unchanged.
