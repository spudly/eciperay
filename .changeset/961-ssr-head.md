---
"@eciperay/server": patch
"@eciperay/client": patch
---

SSR pages now serve the page's real head in the initial HTML (#961): when an SSR route streams the built SPA document template, it substitutes the page's shared #414 head config into the template head before streaming. A public recipe page serves its title, meta description, canonical link, Open Graph and Twitter cards (from `buildPublicRecipeHead`), and its Recipe JSON-LD (from `buildRecipeJsonLd`, now also re-exported from `@eciperay/client/pageHead`) in the head; the `/recipes` discover page serves its Discover title/description/canonical from `buildStaticPageHead` for `/recipes`. Client `PageHead` behavior is unchanged — it re-applies the identical values after hydration.
