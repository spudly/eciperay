---
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

Migrate AppShellPage from @spudly/ui into @eciperay/client (#995, DS #1137 page-migration program): the page's full implementation is copied from the last published @spudly/ui 18 page source into packages/client, composed from @spudly/ui's package-root exports (BigFooterShell, AppTopBar, ContextualTopBar, Row, ScreenContainer, Button, LazySlot, StatusMessage, ConsentBannerView, FeedbackBubbleView, InstallBannerView, and TabBarView all stay behind the DS root export — each is genuinely reused by other pages/views, so none is copied into the host), with its fixtures, stories, and test beside it. The module's public API is unchanged — the AppShellPage component and all AppShellPage* types remain exported from @eciperay/client with the same shapes — so web's AppShell, the app's TabNavigator, and the server's SSR shell keep compiling unchanged, and eciperay can bump to @spudly/ui 19 (which removed the DS original) once this lands. No behavior change — the copy renders the same shell, including the immersive tab-bar presentation, as the DS page.
