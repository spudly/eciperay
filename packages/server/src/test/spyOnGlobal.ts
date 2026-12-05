import {jest} from '@jest/globals';

/**
 * `jest.spyOn(globalThis, key)` replacement for tests that stub a Node
 * global (`fetch`, `setImmediate`).
 *
 * Under Node 26 the vm-context global proxy Jest runs tests in no longer
 * reports globals as own properties of `globalThis` (`'fetch' in
 * globalThis` is false inside a test), so jest-mock concludes the spy does
 * not own the property: `mockRestore()` then DELETES the global instead of
 * restoring it, and the next `spyOn` in the file throws "Property `fetch`
 * does not exist in the provided object". Assigning the mock directly and
 * restoring by reassigning the captured original sidesteps jest-mock's
 * ownership check entirely. The returned mock otherwise behaves like a
 * spyOn spy: it delegates to the original until re-implemented, and
 * `mockRestore()` puts the original back.
 */
export const spyOnGlobal = <K extends 'fetch' | 'setImmediate'>(
  key: K,
): jest.MockedFunction<(typeof globalThis)[K]> => {
  const original = globalThis[key];
  const mock = jest.fn(
    original as (...args: never[]) => unknown,
  ) as unknown as jest.MockedFunction<(typeof globalThis)[K]>;
  (globalThis as Record<string, unknown>)[key] = mock;
  mock.mockRestore = () => {
    (globalThis as Record<string, unknown>)[key] = original;
  };
  return mock;
};
