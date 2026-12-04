---
"@eciperay/app": patch
"@eciperay/client": patch
"@eciperay/web": patch
---

Bump @spudly/ui to 16.2.0 across the app, client, and web hosts and burn down the ProfileScreen `no-page-styling` violation (#812): 16.2.0 adds the ProfilePage load-error state (DS #987), so the app ProfileScreen now passes only the profile load's error message and retry callback via the page's `errorMessage` / `onRetry` props and drops its Tamagui YStack/Text/Button error composition. ProfileScreen's per-file override in `eslint.config.ts` section 10c is removed. The DS error state renders an error Alert with a "Retry" action in place of the profile sections.
