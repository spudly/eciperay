---
"@eciperay/client": patch
"@eciperay/server": patch
---

Rewire the server SSR shell off @spudly/ui's AppShellPage onto the host copy in @eciperay/client (#995, DS #1137 program): renderPublicRecipe, renderRecipes, and buildAppShellProps now take the shell page and its props type from @eciperay/client (new ./AppShellPage subpath export), clearing the last eciperay consumer blocking design-system#1162's deletion of the DS original. The server still pins @spudly/ui ^11 for its remaining DS pages (PublicRecipePage, RecipesPage); the shell's props data is unchanged, so the SSR HTML's content is unchanged.
 Fix round: the server typechecks the shell through a local type boundary (packages/server/src/types/eciperayClientAppShellPage.d.ts, mapped only in tsconfig.typecheck.json) because the client module's @spudly/ui v17 type graph pulls react-native's global fetch declarations into the server's Node/undici program; runtime resolution (Jest, the SSR bundle) still uses the real client source.
