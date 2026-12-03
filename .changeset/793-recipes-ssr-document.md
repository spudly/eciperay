---
'@eciperay/server': patch
'@eciperay/web': patch
---

/recipes now serves a complete HTML document (#793): the SSR render
streams inside the built SPA document, so the client bundle loads and
takes over instead of leaving a scriptless fragment. The design
system's AppShellPage header is server-rendered on /recipes and on
public recipe pages, in both signed-out and signed-in variants. The
web client dual-writes its Supabase session to a cookie (localStorage
remains the client store), which lets the server authenticate document
navigations and render personalized SSR — your recipes, shared-with-me,
and the admin-aware nav — with private, no-store caching; anonymous
renders keep the short public cache.
