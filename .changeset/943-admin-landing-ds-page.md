---
"@eciperay/web": patch
---

Render the admin landing page through the design system (#943): the host
`AdminPage` now renders @spudly/ui's `AdminPage` (design-system #1111,
adopted via the @spudly/ui 17.2.0 bump) instead of raw host markup, so the
Tags and Data Quality entries render as DS link cards — visibly links at
rest — and the page carries the same AdminSectionNav tab navigation as
the other admin pages. `buildAdminNav` gains the third entry (Admin,
`/admin`), so Admin / Tags / Data Quality share identical tab navigation
with each page's own section marked current. The host supplies only the
section data (label, description, href) and the nav; the DS owns the
composition.
