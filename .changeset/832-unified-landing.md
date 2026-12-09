---
'@eciperay/web': patch
'@eciperay/client': patch
---

The `/` surface is now ONE unified landing page (#832): HomeEntry picks
only the auth variant and the DS UnifiedLandingPage renders both — the
guest lead (hero + sign-in/sign-up CTAs) and the personalized signed-in
lead (today's meal plan from `homeTodaysMealPlanQueryOptions` plus
recent recipes with the cook-log form) — over the shared public recipe
rail (`homeRecipeRailQueryOptions`, public-only, rating-first) and the
five feature showcases passed as one `features` array (Tweak, import,
meal planning, the meal cook mode unified timeline from #964, and the
MCP server), whose copy lives in @eciperay/client's new
unifiedLandingCopy. The retired HomePage and MarketingLandingPage
hosts are deleted.
