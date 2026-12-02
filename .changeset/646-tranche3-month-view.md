---
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/client': patch
---

Adopt the @spudly/ui 16 meal-plan month view in the meal plan detail
hosts (#646 tranche 3, DS #954): a dated plan now renders the design
system's month grid — week rows of day cells showing entry titles
truncated at the DS-fixed limit with a "+N more" line — as its
desktop/tablet overview, with the month label and Previous/Next month
navigation above it. The design system page owns the grid and the
truncation; the hosts own the month model and all date math through
the new shared month view-model (`buildMealPlanMonthView`): the
displayed month starts at the plan's anchor month, month navigation
shifts it through the new `onMonthChange` wiring, and selecting a day
in the grid routes through the existing `onFocusedDayChange` into the
day view. Plans with no day anchor keep their existing week grid /
flat entry list rendering.
