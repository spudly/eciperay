---
"@eciperay/app": patch
"@eciperay/client": patch
---

Burn down the `max-lines-per-function` ESLint warnings tracked in #858: every oversized function in packages/client and the packages/app root transformers (jestPoTransformer.cjs, metroTransformer.cjs) is split into small internal helpers with no behavior change, and the temporary 'warn' hold blocks for this rule in eslint.config.ts are removed so the shared config's 'error' severity and test-file exemption now apply as designed.
