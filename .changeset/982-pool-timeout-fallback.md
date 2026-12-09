---
'@eciperay/server': patch
---

fix(server): serve the auth user upsert from the existing row when the local pg pool times out acquiring a connection (pooler saturation, #982), extending the #736 EMAXCONNSESSION fallback to the pg-pool connection-timeout phase
