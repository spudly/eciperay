---
"@eciperay/web": patch
---

Add a production-like Playwright e2e tier (#839): a separate config and spec directory that runs the critical signed-out, read-only paths — the /recipes SSR full-document contract (doctype, script bootstrap, header) asserted on the raw response body, a public recipe page, and header search — against an already-deployed server with SSR on and the real API (E2E_PRODLIKE_BASE_URL, defaulting to the eciperay-next preview app), wired as its own CI workflow on master pushes, workflow_dispatch, and a weekly schedule. The mocked suite keeps its interaction-depth role unchanged.
