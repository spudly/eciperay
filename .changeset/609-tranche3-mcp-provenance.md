---
'@eciperay/types': patch
'@eciperay/server': patch
'@eciperay/mcp-server': patch
---

Add the #609 tranche-3 MCP provenance/visibility fields: `create_recipe` now requires a provenance source type (detail optional — source URL for `import_url`, cookbook identification for `import_cookbook_photo`, free text for `other`) and accepts an optional visibility override; `update_recipe` can record provenance and set visibility on existing recipes. The REST API gains the matching surface — `POST /recipes` accepts declared provenance/visibility (validated by the same per-type rules as the derived path, with the provenance-based public-by-default visibility when no override is given) and a new owner-scoped `PATCH /recipes/:id/provenance` records provenance after creation; visibility updates go through the existing sharing endpoint with its plan and publishing-consent gates.
