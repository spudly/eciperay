---
'@eciperay/web': patch
---

The admin landing page's five strings ("Admin", "Tags", "Manage the
tags recipes are organized with.", "Data Quality", "Work the queue of
recipes with missing data or warnings.") are now in the Lingui catalogs
for both locales (#965), so loading /admin no longer logs "Uncompiled
message detected" warnings and the strings are translatable. The same
extraction pass filled the other ids that had never been catalogued
(the Discover follow/save actions, recipe-form tip reordering, the
saved badge, and the app header search labels in en-XA), and a new
`check:i18n-catalogs` CI gate fails when a source Lingui id is missing
from the catalogs its package loads.
