---
"@eciperay/web": patch
---

Cook mode now takes over the full screen (#950): the recipe and meal cook routes move out of the AppShell branch and render directly under RootLayout (still behind AuthGuard), so cook mode shows no app-shell header, nav, or footer and fills the viewport. All other authenticated routes keep the shell.
