const {
  installFailOnConsoleError,
  installSilenceConsoleLog,
} = require('./failOnConsoleError.cjs');
const jestGlobals = require('@jest/globals');

globalThis.jest = jestGlobals.jest;

// GitHub Actions sets GITHUB_OUTPUT in every job; CLI tests assert on
// stdout writes and must not inherit the CI output file.
delete process.env.GITHUB_OUTPUT;

installFailOnConsoleError();
installSilenceConsoleLog();
