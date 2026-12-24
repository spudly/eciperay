---
"@eciperay/server": patch
---

Import routes now load the database reference-weight store and pass it into recipe preparation (#1384), so a quantity-less garnish ingredient actually receives its marked standard default quantity at import — previously the store was only loaded by the post-save nutrition refresh, so the line was saved quantity-less with no assumed-quantity note. The load is lazy (only when a quantity-less garnish-class line is present) and failure-tolerant: if the store cannot be read, the import still completes and the nutrition refresh counts the line later.
