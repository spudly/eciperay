---
"@eciperay/server": patch
---

Fix recipe image generation requesting 1536x1024 from the image model instead of 1200x1200, which gpt-image-2.5-flare rejects — this broke all automatic recipe image generation.
