---
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/client': patch
---

Adopt @spudly/ui 15.0.0 across the web and app recipe detail hosts
(#610 tranche 3): the version picker and candidate activation contract
are gone — every version now renders as a row in the History section
through the page's `versionHistory` data prop (newest first, the
current version marked), and restoring a non-current version opens the
page's `restoreConfirmation` dialog, whose confirm runs the existing
version-activation endpoint. The lifecycle contract drops its
candidate fields, and the hosts drop their picker/candidate plumbing.
