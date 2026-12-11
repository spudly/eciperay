---
'@eciperay/app': patch
'@eciperay/client': patch
---

Fix shares into Eciperay silently landing on Home (#1097): ShareIntentRouter's held-share delivery gave up after 5 retries (~1.25s), so a share received before the Main branch mounted on a cold start was dropped with no trace. Delivery now retries while the share is held, and each stage (received, held, delivered) records shape-only analytics so a failed share can be traced from PostHog.
