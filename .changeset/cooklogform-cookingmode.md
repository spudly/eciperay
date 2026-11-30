---
'@eciperay/web': patch
'@eciperay/app': patch
---

Adopt the DS CookingModePage `cookLogForm` prop (#664): cooking mode on web and native now passes cook-log data (submit/skip/pending, title, notes placeholder, secondary label) to the DS page, which renders its dark RatingForm in place of the step view, instead of the hosts rendering their local CookLogForm inside a local dark shell. The local cook-log shells are deleted. The local CookLogForm/StarRatingInput components remain only for the Home surfaces, whose DS HomePage exposes no `cookLogForm` prop in @spudly/ui 14.1.0.
