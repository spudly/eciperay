---
'@eciperay/server': patch
---

Fix version saves crashing with `TypeError: rows.map is not a function` (#738): `assertReferencesBelongToVersion` now normalizes its ingredients-lookup result, accepting either a pg QueryResult (`{rows}`) or a bare rows array, so reference-carrying saves no longer throw a TypeError when the query function resolves with the non-QueryResult shape. A reference to another version's ingredient still throws the explicit contract error from #643.
