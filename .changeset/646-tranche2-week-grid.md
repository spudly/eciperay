---
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/client': patch
---

Adopt the @spudly/ui 15 meal-plan week grid in the meal plan detail
hosts (#646 tranche 2, DS #941): a dated plan's week now renders as
the design system's fixed 7-column no-wrap grid on desktop and
tablet widths — a day with more entries than the grid's per-column
limit shows a "+N more" line — and as a single day with
previous/next navigation on phone widths, where every entry
renders. The design system page owns the grid, the truncation, and
the breakpoint switch; the hosts supply the full per-day entry
lists through the shared week view-model, which now documents that
contract and is pinned by tests against host-side truncation.
