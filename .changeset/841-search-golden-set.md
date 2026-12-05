---
"@eciperay/server": patch
---

Add a search golden set (#841): a fixed recipe corpus plus a fixed query list with expected hits and known non-matches, run in the server test suite through the real list-query SQL against a real Postgres (PGlite) with the real pg_trgm `similarity()` — never a mock. The corpus pins the #827 artifacts (searching "salmon" must not return salt-only recipes; lime/melon must not match "lemon") alongside the typo-tolerance hits that must keep working ("chiken", "lemmon"), so new fuzzy or threshold changes have to keep the corpus green.
