---
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/client': patch
'@eciperay/server': patch
---

Adopt @spudly/ui 16.0.0 across the web, app, client, and server hosts
(#610 tranche 4): DS 16 removes recipe status entirely from
RecipeDetailPage and RecipesPage (DS #955), so the recipe detail hosts
no longer pass the placeholder `status` prop — recipes render with no
status badge — and the server's SSR browse-page props no longer pass
the status filter (`statusFilter` / `onStatusFilterChange` /
`showStatusFilter`), so the browse page renders no status filter. The
Mark perfected / Abandon affordances no longer exist in the DS page;
the hosts carried no wiring for them (the lifecycle block already
carried only the tweak actions). The other @spudly/ui 16 additions
(optional provenance, share-text, month-view, and warnings props for
#609 / #749 / #646 / #643) are deliberately not adopted here — those
tranches stack after this one.
