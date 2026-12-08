---
"@eciperay/server": patch
"@eciperay/client": patch
"@eciperay/types": patch
"@eciperay/web": patch
---

Admin data quality: backfill missing recipe images from the queue (#903). The Data Quality page gains a Backfill all action for the whole no-image queue: a new admin-only endpoint processes the queue sequentially through the same auto-generation flow used at import (same model/size and once-per-recipe claim semantics, keyed to each recipe's owner) and reports a per-recipe outcome, which the page lists — attached recipes leave the queue, failed ones stay queued with their outcome visible. Per-entry Generate image failures are no longer silent either: the endpoint now answers non-2xx (502 failed, 429 quota exhausted, 409 already attempted / image raced) carrying the outcome, so the page surfaces its error alert instead of a 200 that read as success.
