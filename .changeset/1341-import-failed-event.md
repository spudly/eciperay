---
"@eciperay/client": patch
---

Track failed recipe imports in PostHog (#1341): the shared analytics catalog gains `recipe_import_failed` {source, failure_kind, attempted_url?}, where failure_kind is classified from the API client's typed errors (network_error, http_error, parse_error, validation_error, unknown_error — never raw error strings), attempted_url carries the URL the user attempted on URL-import failures, and every import flow (URL, image, text, bulk, and AI generation finalize) fires it on failure in both the web and app hosts, at the same layer that fires `recipe_imported`. Duplicate-recipe warnings are not failures and do not fire it.
