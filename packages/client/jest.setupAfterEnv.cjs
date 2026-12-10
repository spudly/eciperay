// Registers the jest-dom matchers (toHaveAttribute, …) the migrated
// page tests use (#1033); the web host registers the same library in
// its vitest setup (src/test/setup.ts).
require('@testing-library/jest-dom');
const {installFailOnConsoleError} = require('../../test/failOnConsoleError.cjs');

installFailOnConsoleError();
