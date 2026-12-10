---
"@eciperay/web": patch
---

Give the top-nav Admin item its icon (#942): the web AppShell now passes `kind: 'admin'` on the Admin nav item, so the design system renders its admin glyph alongside the other nav items' glyphs for admin users (the `admin` nav-item type shipped in @spudly/ui 17.2.0, design-system #1110, adopted by the host in #1035). The SSR shell (`buildAppShellProps`) is unchanged in behavior: the server package pins @spudly/ui ^11, whose nav-item type has no `kind` field and whose icon-name union has no `admin`, so it cannot express the kind — its module comment now records that constraint, and the client takeover renders the glyph from the web shell's data.
