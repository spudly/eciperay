---
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/client': patch
---

Recipe provenance on the import review step (#609 ImportReview
tranche): both hosts (web and app) now pass the provenance props of
@spudly/ui's ImportReviewPage — a shared client module
(`importReviewProvenance`) owns the type list (cookbook / website /
other) and maps the selection to the stored provenance record, with
a cookbook identified by a free-text cookbook name the user types
(no lookup). The selection is seeded from the recipe's stored
provenance, validated (a type plus a validated value: an http(s)
URL for website, non-empty free text otherwise), and saved through
the new `recipesApi.patchProvenance` client method (PATCH
/recipes/:id/provenance) when it differs from the stored record,
before the accept or start-edits confirm action runs.
