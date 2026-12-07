---
'@eciperay/client': patch
---

Burn down the `component-props-tsdoc` ESLint warnings in @eciperay/client for
#858: every component prop in AnalyticsErrorBoundary, AnalyticsProvider,
AuthProvider, and FeedbackPreferenceContext now carries a TSDoc description in
its props type (14 warnings to 0 on a re-audit of current master; 325 warnings
repo-wide down to 311). Comments only — no behavior change and no exports
changed.
