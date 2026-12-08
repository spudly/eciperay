---
"@eciperay/server": patch
---

Serve Digital Asset Links (#823): `GET /.well-known/assetlinks.json` now returns the real association JSON (content-type application/json) declaring the Android app `com.eciperay` with the Play App Signing key's SHA-256 fingerprint, instead of the SPA fallback's index.html — so Android password managers can offer the saved eciperay.com credential inside the app. The route is registered with the other server-served top-level files (robots.txt, sitemap.xml) ahead of the web static/SPA fallback.
