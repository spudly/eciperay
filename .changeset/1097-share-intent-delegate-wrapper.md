---
'@eciperay/app': patch
---

Fix Android share delivery (#1097): MainActivity now wraps its delegate in Expo's ReactActivityDelegateWrapper, the only dispatcher of expo-share-intent's activity-lifecycle listener. Without it the launch intent from a cold-start share (e.g. a URL shared from Chrome) was never captured natively, so shares opened the app on Home instead of routing to the matching import screen.
