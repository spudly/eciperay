---
"@eciperay/server": patch
"@eciperay/client": patch
---

URL imports now classify bot-challenge interstitials as a blocked fetch (#1352): when a site answers the import fetch with a challenge page instead of a refusal status (SiteGround's sgcaptcha "Robot Challenge" meta-refresh, Cloudflare's "Just a moment" / challenge-platform pages, captcha interstitial hosts, or a small challenge script/redirect stub), the import fails with the existing fetch-failure copy ("We couldn't fetch that page — the site may be blocking imports. Try pasting the recipe text instead.") instead of the no-recipe-found message, and the response carries the machine-readable `blocked_by_site` code. The client analytics vocabulary gains `blocked_by_site` as a `recipe_import_failed` failure_kind (#1341), classified from that code, so blocked imports are distinguishable from genuinely recipe-less pages in PostHog.
