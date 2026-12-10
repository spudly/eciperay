---
"@eciperay/app": patch
---

Fix the Android release build broken by @posthog/react-native-plugin v3 (#1071): the plugin adds its architecture-specific Kotlin sources (src/newarch, containing the PosthogReactNativePluginSpec typealias its module extends) only via java.srcDirs, which AGP 9's built-in Kotlin source set does not inherit, so the spec was never compiled and :posthog_react-native-plugin:compileReleaseKotlin failed with "Unresolved reference 'PosthogReactNativePluginSpec'". The app root build.gradle already mirrors Java source directories into the Kotlin source set for react-native-localize, which has the same pattern; the posthog plugin subproject is now covered by the same mirror.
