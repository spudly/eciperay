---
"@eciperay/web": patch
---

Wire the admin section into the web app: the data-quality queue is now reachable at /admin/data-quality behind the admin guard, both admin pages carry the shared admin section navigation, and admins get an Admin link in the top nav leading to a new admin landing page that links to Tags and Data Quality.
