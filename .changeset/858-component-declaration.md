---
'@eciperay/client': patch
---

Burn down the `component-declaration` ESLint warnings in @eciperay/client for
#858: AnalyticsProvider, AnalyticsErrorBoundaryProvider, AuthProvider,
FeedbackPreferenceContextProvider, and FeedbackPreferenceProvider are now
declared as `FC<Props>` arrow components, with the two
FeedbackPreferenceContext components' previously inline props extracted into
named props types (their TSDoc is unchanged), and the test `Probe` component
in FeedbackPreferenceContext.test is likewise typed with `FC<ProbeProps>`.
A re-audit on current master found 6 `component-declaration` warnings
repo-wide, all in packages/client; this brings that rule to 0 (95 warnings
repo-wide down to 89). Types only — no behavior change and no exports changed.
