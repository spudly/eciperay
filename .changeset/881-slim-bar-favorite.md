---
"@eciperay/web": patch
---

Enable the saved/favorite button on the recipe detail slim bar (#881, completing the #794 save model's last host surface): the web AppShell now always supplies the favorite member of the contextual header that #818 plumbed and shipped hidden — the button reflects the viewer's saved state from the discovery saved list, toggling saves/unsaves through the discovery API and invalidates the saved-recipes cache the browse reads, and a signed-out viewer's press goes to sign-in instead of saving. The button renders on mobile web (desktop web keeps the standard header, per DS #1069). Native has no slim bar or DS favorite prop yet, so the native button remains future DS work.
