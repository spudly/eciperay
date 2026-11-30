---
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/client': patch
---

Adopt the DS HomePage `cookLogForm` prop (#722, @spudly/ui 14.4.0 / design-system#930): Home on web and native now passes cook-log data (recipeId, title, notes placeholder, secondary label, submit/skip/pending) to the DS HomePage, which renders its light RatingForm as the open row's accessory, instead of the hosts rendering local cook-log forms under the page. The local CookLogForm and StarRatingInput components (web + app), their tests, and the web `.cook-log-notes` CSS block are deleted. @spudly/ui bumps ^14.3.0 → ^14.4.0 for web, app, and client via a minimal-delta lockfile swap.
