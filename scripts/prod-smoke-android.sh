#!/usr/bin/env bash
set -euo pipefail

# Android production smoke, run inside the emulator by
# reactivecircus/android-emulator-runner (prod-smoke.yml).
#
# This lives in a checked-in script because the emulator-runner action
# executes its `script:` block line by line as separate `sh -c` calls:
# a multi-line if/then/fi block in the workflow dies with
# "end of file unexpected (expecting \"fi\")" before the sign-in flow
# ever runs (issue #1053, diagnosed on #876). The workflow therefore
# invokes this file on a single line and all control flow lives here.

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

adb install -r packages/app/android/app/build/outputs/apk/release/app-release.apk
maestro test packages/app/e2e/maestro/06-prod-launch.yaml

# The sign-in half of the gate needs the dedicated production smoke
# account; without its secrets the release is not verified, so fail
# loudly (the workflow's failure step files the bug) instead of
# silently passing on launch alone.
if [ -z "${PROD_SMOKE_EMAIL:-}" ] || [ -z "${PROD_SMOKE_PASSWORD:-}" ]; then
  echo "::error::PROD_SMOKE_EMAIL/PROD_SMOKE_PASSWORD secrets are not set: the Android sign-in smoke cannot run (issue #838)."
  exit 1
fi
maestro test -e PROD_SMOKE_EMAIL="$PROD_SMOKE_EMAIL" -e PROD_SMOKE_PASSWORD="$PROD_SMOKE_PASSWORD" packages/app/e2e/maestro/05-prod-sign-in.yaml
