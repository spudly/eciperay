---
"@eciperay/client": patch
---

Admin Data Quality queue rows now load their thumbnails through the image resize API at the 64px row-thumbnail width instead of downloading each recipe's full-size image (#1270). Non-bucket and missing images behave as before.
