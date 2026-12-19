---
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

Adopt @spudly/ui 19.2.0's static Tamagui configuration stylesheet (#1327, DS #1254): bump @spudly/ui from ^19.1.0 to ^19.2.0, import `@spudly/ui/styles.css` in the web entry ahead of the app's own CSS so Vite folds it into the content-hashed bundle stylesheet, and set the `TAMAGUI_DID_OUTPUT_CSS` define in both the Vite client config and the esbuild SSR bundle so TamaguiProvider stops inlining the configuration CSS block into every server-rendered document.
