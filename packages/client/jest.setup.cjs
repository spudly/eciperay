const {jest: jestGlobals} = require('@jest/globals');

globalThis.jest = jestGlobals;

// --- react-native-web preload (react-native-web 0.22 ESM cycle) ---
// react-native-web 0.22 is pure ESM (type: module, no CJS entry). When a
// test file's import graph reaches react-native-svg first, svg's
// fetchData requires 'react-native' (jest-mapped to react-native-web)
// while react-native-web itself is still loading higher in the same
// graph, and Node's require(esm) cycle ban kills the suite:
// "Cannot require() ES Module .../react-native-web/dist/index.js in a
// cycle". Loading react-native-web to completion here — setupFiles run
// before the test file's module graph — leaves no partial load for the
// svg chain to collide with.
require('react-native-web');

// --- jsdom polyfills for Tamagui ---
// jsdom lacks ResizeObserver (used by Tamagui Tabs, which the
// migrated MealsHubPage renders). Minimal no-op stub so components
// render in tests; visual behavior is unaffected in real browsers.
// Mirrors the web package's test setup (packages/web/src/test/setup.ts).
if (globalThis.ResizeObserver === undefined) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub;
}
