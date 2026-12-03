---
"@eciperay/app": patch
---

Adopt the `no-page-styling/no-page-styling` ESLint rule at `error` for `packages/app/src` and `packages/web/src` (#803; the export already ships in the pinned @spudly/eslint-config 0.8.0): direct `tamagui` imports, `className`, and inline `style` props are now banned in app/web source, with carve-outs for the Tamagui provider bootstrap in the app entry points and per-file burn-down overrides tied to follow-ons #811–#815. TabNavigator now reads its tab-bar tint colors from the DS `eciperayTheme` object instead of a direct tamagui `useTheme` import.
