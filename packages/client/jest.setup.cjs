const {jest: jestGlobals} = require('@jest/globals');

globalThis.jest = jestGlobals;

// --- jsdom polyfills for Tamagui ---
// jsdom lacks ResizeObserver (used by Tamagui Tabs, which the
// migrated MealsHubPage renders). Minimal no-op stub so components
// render in tests; visual behavior is unaffected in real browsers.
// Mirrors the web package's test setup (packages/web/src/test/setup.ts).
if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub;
}
