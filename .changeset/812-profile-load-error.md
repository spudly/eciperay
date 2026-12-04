---
"@eciperay/app": patch
"@eciperay/client": patch
"@eciperay/web": patch
---

Bump @spudly/ui to 16.2.0 across the app, client, and web hosts and burn down the ProfileScreen `no-page-styling` violation (#812): 16.2.0 adds the ProfilePage load-error state (DS #987), so the app ProfileScreen now passes only the profile load's error message and retry callback via the page's `errorMessage` / `onRetry` props and drops its Tamagui YStack/Text/Button error composition. ProfileScreen's per-file override in `eslint.config.ts` section 10c is removed. The DS error state renders an error Alert with a "Retry" action in place of the profile sections.
The same bump's other 16.2.0 breaking changes are adopted in this PR where they are not part of the #806 single-search adoption: RecipeDetailPage's guest form no longer carries a CTA bar (DS #974), so the web RecipeGuestHost drops its ctas / sign-up / clone / get-the-app plumbing; RecipesPage's removed filter/sort props (DS #973) are no longer passed by the web and app hosts; and the web Vite/Vitest configs resolve @react-native-picker/picker (new in DS 16.2's SelectField) to its compiled ESM entry, since its react-native entry is Flow-typed source that fails every web suite with "Unexpected token 'typeof'".
