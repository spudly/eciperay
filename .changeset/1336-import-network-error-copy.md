---
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

URL import failures with no server response now show human copy explaining that the server couldn't be reached — it may have taken too long or the connection dropped — and inviting a retry, instead of the raw request path (#1336). Server-returned import errors still show their own message.
