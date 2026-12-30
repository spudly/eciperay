# Play Store listing assets

Assets for the Google Play listing of Eciperay (`com.eciperay`), produced for
issue #30. Uploading these in Play Console is separate work (Stephen's Console
step / the sibling rollout chain) — this folder is the upload source, nothing
here has been listed on Play by this change.

## Files

| File | Play Console field | Spec | Provenance |
| --- | --- | --- | --- |
| `icon-1024.png` | App icon (master) | 1024×1024 PNG, RGBA | Copied from `assets/logos/generated/png/logo-1024.png` (logo pipeline output from `assets/logos/master/mark.svg`, current terracotta theme `#c2410c` / cream `#fffdf8`) |
| `icon-512.png` | App icon (Console upload size) | 512×512 PNG, RGBA | Copied from `assets/logos/generated/png/logo-512.png` — Play Console's listing-icon field takes 512×512; the 1024 file satisfies the issue criterion and is the future-proof master |
| `feature-graphic.png` | Feature graphic | 1024×500 PNG, RGB (no alpha, flattened on the brand background) | Composited with `sharp` from the generated dark lockup `assets/logos/generated/logo-horizontal-dark.svg` on the brand background `#c2410c`, with the approved short description as the tagline. Editable source: `source/feature-graphic.svg` |
| `descriptions.md` | Short + full description | Short 76 / 80 chars; full 828 / 4,000 chars (machine-counted) | Approved by Stephen 2026-12-30 |
| `screenshots/` | Phone screenshots | PNG, portrait, raw captures (no framing/captions) | **Not yet captured — see below** |

## Android launcher mipmaps

The committed mipmaps were stale: they still rendered the old teal mark
while the current master mark is terracotta. All five densities were
regenerated in this change from the current master (square set from
`logo-1024.png`; round set from the generated `logo-circle.svg` variant):

| Density | Size |
| --- | --- |
| mdpi | 48×48 |
| hdpi | 72×72 |
| xhdpi | 96×96 |
| xxhdpi | 144×144 |
| xxxhdpi | 192×192 |

Each density has both `ic_launcher.png` and `ic_launcher_round.png` under
`packages/app/android/app/src/main/res/mipmap-*/`. Round-mask check: the
round set is rendered from the circle variant, whose artwork sits inside
the circular mask — the spoon and grid are not clipped.

## Screenshots — outstanding

Phone screenshots are **not** in this change yet. Capturing them requires
all of the following, none of which was available in the environment this
change was produced in:

- An Android emulator or physical device running the **release** build
  (`com.eciperay`, display name "Eciperay" — never the `com.eciperay.dev`
  Dev build).
- The QA dataset seeded first with presentable recipe titles (no `QA —`
  prefixed titles in public assets, per Stephen's 2026-12-30 approval),
  then raw captures of: recipes list, recipe detail, import, cooking mode,
  meal plan, shopping list.

No mockups, Storybook renders, or web screenshots may be substituted for
these phone captures.

## Upload checklist (Play Console, in order)

1. Store listing → App icon: upload `icon-512.png` (keep `icon-1024.png`
   as the master if Console ever raises the size).
2. Store listing → Feature graphic: upload `feature-graphic.png`.
3. Store listing → Short description: paste the short description from
   `descriptions.md`.
4. Store listing → Full description: paste the full description from
   `descriptions.md`.
5. Store listing → Phone screenshots: upload the raw captures from
   `screenshots/` once they exist (minimum 2, target 6).
