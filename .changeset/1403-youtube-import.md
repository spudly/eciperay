---
"@eciperay/server": minor
---

URL imports now handle YouTube videos (#1403): a YouTube watch, youtu.be, Shorts, embed, or live URL takes a video path instead of the page scrape — the video's description and best caption track (manual captions preferred, auto-generated otherwise) are fetched via YouTube's internal player (innertube) API and fed into the same AI extraction the text importer runs, with provenance recorded as import_url with the video URL and the channel as author. Failures on this path are honest about what happened: a refused or bot-walled request says YouTube refused it, and a video with no caption track says it has no transcript — never the generic "no recipe on this page".
