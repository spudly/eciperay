---
"@eciperay/server": patch
---

Let the admin data-quality Run linking action run on partially-linked recipes (#1079). Previously any stored link made the action return `skipped-already-linked`, so a collective mention on a partially-linked recipe could not be fixed from the data-quality page. The linking proposal is now union-merged with the version's stored links — an existing stored link is never dropped — and a pass over an already-linked recipe reports outcome `expanded-links` instead of a silent skip.
