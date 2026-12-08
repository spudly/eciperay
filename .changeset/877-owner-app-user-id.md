---
"@eciperay/web": patch
"@eciperay/app": patch
---

Fix the recipe detail owner check comparing the recipe's owner (an app `users.id`) against the session's Supabase auth uid, which silently served every owner the non-owner guest form with no Edit action. Ownership is now decided against the app user id returned by GET /auth/me in the web page, the web detail host, and the app detail view.
