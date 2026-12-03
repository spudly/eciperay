---
"@eciperay/server": patch
---

Request AI-generated recipe images at 1200x1200 from the new default image model (`gpt-image-2.5-flare`; `OPENAI_IMAGE_MODEL` still overrides it) and validate the returned image's dimensions with sharp before storage — a return that is not exactly 1200x1200 (or cannot be decoded) now fails the generation instead of being stored.
