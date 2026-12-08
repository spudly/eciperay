---
"@eciperay/app": patch
"@eciperay/client": patch
"@eciperay/web": patch
---

Recipe detail now polls for the auto-generated image (#879): while a freshly saved recipe's imageUrl is still null and its ~2-minute generation window is open, the web and app detail hosts mark the view image-pending — RecipeDetailPage renders its skeleton hero at the host-supplied aspect ratio derived from the generation size (1536x1024 → 3/2, held once in @eciperay/client) — and refetch the detail query every 5 seconds until the image arrives or the window expires. Recipes that already have an image, and imageless recipes past the window, are never polled and render as before.
