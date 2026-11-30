---
'@eciperay/web': patch
'@eciperay/app': patch
---

Replace the local profile sections with DS ProfilePage data props (#666): web and app now pass `authorDisplay`, `familySharing`, and `showLess` data props (DS #873, @spudly/ui 14.3.0) to the DS `ProfilePage`, which renders those sections itself, and the seven local files — web's ProfileAuthorDisplaySection / ProfileFamilySharingSection / ProfileShowLessSection and app's AuthorDisplayForm / FamilySharingForm / ShowLessForm / profileSection primitives — are deleted. Settings behavior (author display, family sharing grants, show-less preferences) is unchanged; the hosts keep the queries, form state, and mutations.
