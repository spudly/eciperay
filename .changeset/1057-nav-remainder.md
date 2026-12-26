---
"@eciperay/app": patch
"@eciperay/client": patch
---

Adopt the remaining shared native nav model pieces (#1057): tab sections now carry an optional badge through the shell's tab-bar data (DS #1310, @spudly/ui 23), and the Recipes list tab root renders its header through the shell's root-header slot (DS #1311) — title, expanding search, and the discovery-deck toggle as data rendered by the DS RootHeaderBar — retiring the last react-navigation library header.
