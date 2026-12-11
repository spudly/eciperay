---
"@eciperay/server": patch
"@eciperay/client": patch
"@eciperay/types": patch
"@eciperay/web": patch
---

Fix intermittent "AI service error" (502) failures when running ingredient linking (#1077). The AI linking pass now requests up to 8192 output tokens instead of 2048, so long recipes no longer truncate mid-JSON, and a `max_tokens` stop is treated as the truncation it is. When the AI layer still fails — an upstream Anthropic error after retries, a connection failure, or an unparseable/truncated response — the endpoint now returns the deterministic text-matching proposal instead of a bare 502: the proposal is flagged `source: "matcher-only"` and carries a visible notice. The admin data-quality Run linking action persists a fallback proposal with outcome `linked-matcher-only` and surfaces the notice on the page, and the recipe editor applies a fallback proposal while showing its notice. Genuine non-AI errors still propagate as errors.
