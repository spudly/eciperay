# Play Store listing assets

Assets for the Google Play listing of Eciperay (`com.eciperay`), produced for
issue #30. Uploading these in Play Console is separate work (Stephen's Console
step / the sibling rollout chain) — this folder is the upload source, nothing
here has been listed on Play by this change.

## Files

| File | Play Console field | Spec | Provenance |
| --- | --- | --- | --- |
| `icon-1024.png` | App icon (master) | 1024×1024 PNG, RGBA | Copied from the design system's approved brand assets: `assets/brand/eciperay/app-icon-1024.png` in spudly/design-system (the “Ecipe-ray” mark — terracotta sun and rays behind a sage recipe card with a cream E, on the Warm Harvest paper field `#faf6f0`; DS #861, geometry in `src/icons/BrandMark.tsx`) |
| `icon-512.png` | App icon (Console upload size) | 512×512 PNG, RGBA | Copied from `assets/brand/eciperay/icon-512.png` in spudly/design-system — Play Console's listing-icon field takes 512×512; the 1024 file satisfies the issue criterion and is the future-proof master |
| `feature-graphic.png` | Feature graphic | 1024×500 PNG, RGB (no alpha, flattened on the brand background) | Composited from the design system's horizontal lockup (`assets/brand/eciperay/lockup-horizontal.png` in spudly/design-system) on the Warm Harvest paper field `#faf6f0`, with the approved short description as the tagline. Editable source: `source/feature-graphic.svg` (embeds the DS lockup artwork) |
| `descriptions.md` | Short + full description | Short 76 / 80 chars; full 828 / 4,000 chars (machine-counted) | Approved by Stephen 2026-12-30 |
| `screenshots/` | Phone screenshots | PNG, portrait, raw captures (no framing/captions) | **Not yet captured — see below** |

## Android launcher mipmaps

The committed mipmaps were stale: they still rendered the old teal spoon
mark. All five densities were regenerated in this change from the design
system's approved app icon (`assets/brand/eciperay/app-icon-1024.png` in
spudly/design-system, DS #861): the square set is a direct resize of that
icon, and the round set applies a circular mask to the same artwork.

| Density | Size |
| --- | --- |
| mdpi | 48×48 |
| hdpi | 72×72 |
| xhdpi | 96×96 |
| xxhdpi | 144×144 |
| xxxhdpi | 192×192 |

Each density has both `ic_launcher.png` and `ic_launcher_round.png` under
`packages/app/android/app/src/main/res/mipmap-*/`. Round-mask check: the
round set's artwork sits inside the circular mask — the sun, rays, and
recipe card are not clipped.

> **2027-01-01 correction (Stephen's direction):** the first version of
> this change built the store icons, mipmaps, and feature graphic from the
> old spoon logo in this repo's `assets/logos/` pipeline. Those assets
> were replaced wholesale with the design system's approved brand assets
> above — the spoon artwork appears nowhere in this change.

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
