---
"@eciperay/client": patch
---

Fix AdminDataQualityPage outcome toasts never auto-dismissing (#1085): the page rendered the presentational `Toast` card from state that was only cleared by the next operation. The page now runs the same 4000ms auto-dismiss timer the DS AdminUsersPage adopted in design-system#1186 — a visible toast clears itself after 4 seconds, and a new toast restarts the timer. Covered by fake-timer unit tests asserting both the success and failure toasts dismiss at 4000ms.
