---
'@eciperay/web': patch
---

The analytics consent banner and the mobile app install banner on the web
are now rendered by the design system's AppShellPage from host data props:
the web host no longer renders its own banner components, and only the
consent/install state (stored preference, accept/decline, dismissal)
stays in the host. Accepting still enables analytics and declining still
turns it off, exactly as before, and dismissing the install prompt still
stores the dismissal.
