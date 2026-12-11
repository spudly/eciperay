---
"@eciperay/server": patch
---

Link ingredients automatically on create, import, and edit (#1078). The deterministic ingredient matcher now runs on every recipe write through the shared save layer — manual create, edit/version save (including version-content edits) — unioned with any references the caller already sent, so recipes no longer arrive unlinked unless the author hand-assigns links or clicks "Run linking". Imports (URL, text, image, bulk) additionally get one automatic AI linking pass after the save commits: it persists the AI-completed proposal (falling back to the matcher-only proposal when the AI layer fails, per #1077) and never fails the import. In the editor, AI linking remains the manual "Run linking" enhancement on top of the always-present matcher links.
