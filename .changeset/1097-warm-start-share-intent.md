---
"@eciperay/app": patch
---

Fix warm-start shares opening Home instead of the matching import screen (#1097): MainActivity is singleTask, so a share into an already-running app arrives via onNewIntent without recreating the activity — and expo-share-intent only stores the launch intent in its onCreate lifecycle listener, so the warm intent was never stored in the singleton its getShareIntent reads and the share was silently dropped. MainActivity now mirrors that store in onNewIntent, so a warm share is picked up by the same JS refresh path (AppState-active getShareIntent) that delivers cold-start shares.
