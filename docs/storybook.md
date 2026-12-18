# Host Storybooks (web + native) — #991

Eciperay has its own Storybooks so the DS #1137 page migrations can move each
page's stories into this repo with the page files (DS #1137 §2: each host gets
its own Storybook, web and native, set up before its first page migration;
Chromatic is kept and wired the same way as the design system's). The
hand-rolled DSVR system is not part of this — it is dropped separately in the
design system (spudly/design-system#1142).

## Web — `packages/web/.storybook`

- Config: `packages/web/.storybook/main.ts` (`@storybook/react-vite`, stories
  glob `packages/web/src/**/*.stories.@(ts|tsx)`), preview in
  `packages/web/.storybook/preview.tsx` — the app's own provider stack (Lingui
  i18n → `@spudly/ui` VoiceProvider → Tamagui with the hosts' single
  `eciperayTamaguiConfig` from `@eciperay/client`), with a light/dark Warm
  Harvest theme toolbar.
- Run: `npm run storybook` (repo root) or
  `npm run storybook --workspace=packages/web` — dev server on port 6006. Static
  build: `npm run build-storybook`.
- Seed stories: `packages/web/src/components/RouteErrorView.stories.tsx`.
  Migrated pages' stories land beside their page files under
  `packages/web/src/pages/` in the same CSF shape.

## Native — `packages/app/.rnstorybook`

- Config: `packages/app/.rnstorybook/main.ts` (`@storybook/react-native`,
  stories glob `packages/app/src/**/*.stories.@(ts|tsx)`, on-device
  controls/actions/backgrounds/notes addons), preview in
  `packages/app/.rnstorybook/preview.tsx` — the same provider stack the native
  app mounts in `App.tsx`.
- The on-device root is `packages/app/Storybook.tsx`; the generated story index
  is `packages/app/.rnstorybook/storybook.requires.ts` (regenerate with
  `npm run storybook:generate --workspace=packages/app` — never edit it by
  hand).
- Entry: `packages/app/index.storybook.js` registers the Storybook root under
  the app name with the same polyfills as `index.js`. The production entry
  (`index.js`) is untouched; to browse on a device, start Metro from the
  Storybook entry (`npm run storybook:react-native --workspace=packages/app`
  regenerates the story index and starts Metro) and point the dev build's entry
  at `index.storybook.js`.
- Seed stories: `packages/app/src/stories/RouteErrorPage.stories.tsx`. Migrated
  pages' native stories land beside their screens under
  `packages/app/src/screens/`.

## Chromatic

Two workflows mirror the design system's pair. Trigger model
(Stephen, 2026-12-17): every PR publishes its Storybook build to
Chromatic, publish-only — the job exits once the build uploads, so a
viewable Storybook exists for every change. Snapshot comparisons run
only on finalization PRs — the Version Packages PR
(`changeset-release/*`) and the release branch PR (`release/*`) —
while a release is being finalized (and on manual
`workflow_dispatch` runs for RN). TurboSnap scopes the web snapshot
runs:

- `.github/workflows/chromatic.yml` — web. Publishes `packages/web`'s
  Storybook via chromaui/action with `onlyChanged: true` on every PR;
  regular PRs pass `exitOnceUploaded`, and a finalization PR's run
  runs the full snapshot flow and carries the visual verdict.
- `.github/workflows/chromatic-rn.yml` — React Native. Two jobs: build
  the Storybook APK with `chromatic react-native-build`, then publish
  the prebuilt artifact with `chromatic --storybook-build-dir` from
  `packages/app` (which carries `chromatic.config.json` →
  `.rnstorybook`). Regular PRs publish with `--exit-once-uploaded`;
  finalization PRs and manual runs run the full snapshot flow.

### One-time setup (Stephen)

Chromatic projects and tokens are account-side; only Stephen can create them:

1. Create a Chromatic project linked to `spudly/eciperay` (web) and store its
   token as the repo secret `CHROMATIC_PROJECT_TOKEN`.
2. Create a second, React Native Chromatic project for this repo and store its
   token as the repo secret `CHROMATIC_RN_PROJECT_TOKEN`.
3. On the first RN build, confirm the Chromatic build bundles the Storybook
   entry (`packages/app/index.storybook.js`) rather than the app entry; if the
   project's build command needs the entry named explicitly, set it there.
4. Accept the seeded baselines in Chromatic's UI.

Until the secrets exist, the workflows' publish steps fail in their own checks
only — CI (`ci-gate`) is unaffected, and the label gates keep the workflows from
running at all on ordinary PRs.
