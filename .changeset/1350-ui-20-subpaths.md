---
"@eciperay/app": patch
"@eciperay/client": patch
"@eciperay/web": patch
---

Adopt @spudly/ui 20.0.0 per-entry subpath imports (#1350, DS #1258): every @spudly/ui import in app, client, and web now names the subpath that owns the symbol (pages, widgets, views, icons, contexts, themes, tokens, voice, tamagui.config), the web entry imports @spudly/ui/styles/eciperay.css instead of the removed root styles.css, and the Vite treeshake.moduleSideEffects workaround added for #1325 is removed — 20.0.0 declares sideEffects ["**/*.css"] itself and subpath imports let the bundler drop unused DS modules on its own. Per-route initial JS (production build, PR #1332's entry + route chunk closure method, brotli at default level) drops on every measured route: entry closure 1,674,500 → 1,614,675 raw bytes (414,764 → 406,255 brotli), / 1,679,447 → 1,633,869 (416,930 → 412,616), recipe page 1,694,331 → 1,643,632 (420,910 → 416,053), /admin 1,675,639 → 1,615,782 (415,291 → 406,768). The server package keeps its legacy @spudly/ui ^11 pin, untouched.
