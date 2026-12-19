---
'@eciperay/server': patch
---

Load the SSR renderer bundle through `vm.SourceTextModule` instead of a dynamic import. The production server runs under tsx, whose module loader re-transforms the pre-bundled 6 MB renderer file on import and inflated the first document render's footprint by ~500 MB RSS; evaluating the bundle directly in V8 keeps the first-render growth to the web graph's own cost. The production start script now passes `--experimental-vm-modules` so the VM loader is available (with a native-import fallback where it is not).
