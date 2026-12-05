---
"@eciperay/web": patch
---

Fill the coverage gaps that failed the 100% gates on master (#845): tests for the client search-help content, the server admin data-quality error paths, provenance's unknown-source default, and dimension-less generated images. The signed-out recipes page now also seeds its filters from saved location state (#468), mirroring the signed-in host — without that seeding path its filter empty-message could never render for a signed-out viewer.
