/**
 * Fail the current test when console.error is called.
 * Works with Jest and Vitest (globals: true).
 */

const formatConsoleArgs = args =>
  args
    .map(arg => {
      if (typeof arg === 'string') {
        return arg;
      }
      if (arg instanceof Error) {
        return arg.stack ?? arg.message;
      }
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(' ');

const installFailOnConsoleError = () => {
  if (typeof beforeEach !== 'function' || typeof afterEach !== 'function') {
    throw new Error(
      'installFailOnConsoleError must run from Jest/Vitest setupFilesAfterEnv',
    );
  }
  const originalConsoleError = console.error;
  /** @type {unknown[][]} */
  const errors = [];

  // Patterns for React act() warnings that are benign with Tamagui components
  // (they trigger async state updates that are hard to wrap in tests).
  // Tamagui also injects a <style> tag whose CSS (custom properties,
  // @scope rules) jsdom's CSS parser cannot handle ("Could not parse
  // CSS stylesheet"); the CSS is valid — this is a jsdom limitation,
  // not an application error. The web host's vitest setup filters the
  // same noise for the same reason (packages/web/src/test/setup.ts).
  // Under Jest the jsdom error reaches console.error as a plain
  // jsdomError object (formatted as JSON), so match its
  // "type":"css parsing" marker as well as the message form.
  const ignoredPatterns = [
    /not wrapped in act\(\.\.\.\)/,
    /overlapping act\(\) calls/,
    /Could not parse CSS stylesheet/,
    /"type":\s*"css parsing"/,
    // React 19's wording for the same benign case when the Tamagui
    // update is a transition (e.g. a Sheet/Portal dispatch from
    // @spudly/ui 17.2's servings BottomSheet): the act-environment
    // flag is off when the deferred update lands.
    /The current testing environment is not configured to support act\(\.\.\.\)/,
  ];

  const shouldIgnore = args => {
    const text = formatConsoleArgs(args);
    return ignoredPatterns.some(pattern => pattern.test(text));
  };

  beforeEach(() => {
    errors.length = 0;
    console.error = (...args) => {
      if (!shouldIgnore(args)) {
        errors.push(args);
      }
      originalConsoleError.apply(console, args);
    };
  });

  afterEach(() => {
    console.error = originalConsoleError;
    if (errors.length === 0) {
      return;
    }
    const testName = expect.getState().currentTestName ?? '(unknown test)';
    const details = errors
      .map((args, index) => `  [${index + 1}] ${formatConsoleArgs(args)}`)
      .join('\n');
    throw new Error(
      `console.error was called during "${testName}":\n${details}`,
    );
  });
};

const installSilenceConsoleLog = () => {
  if (typeof beforeEach !== 'function') {
    throw new Error(
      'installSilenceConsoleLog must run from Jest/Vitest setupFilesAfterEnv',
    );
  }

  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });
};

module.exports = {
  formatConsoleArgs,
  installFailOnConsoleError,
  installSilenceConsoleLog,
};
