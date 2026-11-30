---
'@eciperay/web': patch
---

Replace the web host's local FeedbackBubble component with the DS
feedback-bubble surface: RootLayout now mounts @spudly/ui's
FeedbackBubbleView with the existing FeedbackForm host as its panel
content, keeping the host's gating (feedback shortcut + analytics
consent) and open state. The local bubble/panel component and its
`.feedback-panel` sizing rules in the web stylesheet are deleted —
bubble position, panel sizing, and open/close behavior are unchanged,
now owned by the design system.
