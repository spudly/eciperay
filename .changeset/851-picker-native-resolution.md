---
"@eciperay/app": patch
---

Fix the Android release bundle failing on master with "Could not find component config for native component" for the picker (#851): @spudly/ui 16.3.0's compiled SelectField imports "./nativePicker.js" and Metro only applies platform-extension selection to extensionless requests, so the emitted nativePicker.native.js (which re-exports the picker through its codegen-registered bare entry) was never selected. The app's Metro resolver now tries the platform and ".native" variants of explicit ".js" imports on Android/iOS first — the same rewrite the design-system's storybook resolver applies to its sources — with regression tests pinning the selection. The Android workflow also no longer skips the AAB build and emulator suite on PRs that change the @spudly/ui version or the picker/Metro resolution surface, so this defect class surfaces on the PR that causes it instead of on the release PR.
