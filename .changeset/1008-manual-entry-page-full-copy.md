---
"@eciperay/client": patch
---

Complete the ManualEntryPage migration (#1008, DS #1137): the host module in @eciperay/client is now the full inlined copy of the design-system page instead of a thin delegation wrapper over @spudly/ui/pages. The page code lives in the host package; only its genuinely reused widgets and shell stay behind the @spudly/ui subpath exports (BigFooterShell from @spudly/ui/pages, ScreenContainer and Text from @spudly/ui/widgets, useVoice from @spudly/ui/voice) — no dependent view is consumed only by this page. Behavior, props, stories, and tests are unchanged.
