---
"@eciperay/app": patch
---

Fix Android sign-in and session restore failing with "Property 'ReadableStream' doesn't exist" (#822): Hermes provides no web-streams globals while @supabase/supabase-js references them, so the app entry now loads `web-streams-polyfill/polyfill` (ReadableStream/WritableStream/TransformStream) before the Supabase client is created, with a regression test pinning that the globals are installed.
