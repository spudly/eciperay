---
"@eciperay/app": patch
---

Fix an Android crash ("undefined cannot be used as a constructor") when a screen formatted a plural message — for example the Meals hub's entry and recipe counts. Hermes provides no Intl.PluralRules, and the @formatjs polyfills that supply it were never imported, so Lingui's plural formatting threw; the app's i18n module now loads the polyfills before any plural message is formatted.
