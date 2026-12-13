---
'@eciperay/app': patch
---

Fix the fatal Android crash after AI recipe generation (and after imports) (#1152): the app died with `IllegalViewOperationException: Can't find ViewManager 'RNCAndroidDropdownPicker'` when the ImportReview screen — the screen both flows land on — rendered the design-system SelectField's native Picker. `@react-native-picker/picker` was only a transitive dependency of `@spudly/ui`, and React Native autolinking registers native modules only for the host app's direct dependencies, so the ViewManager was never linked into the build. The app now declares `@react-native-picker/picker` as a direct dependency (verified: `react-native config` now lists it with its Android source dir and iOS podspec), with a manifest regression test guarding the declaration.
