module.exports = api => {
  const isTest = api.env('test');

  return {
    presets: ['module:@react-native/babel-preset'],
    plugins: [
      // zod v4 ships `export * as ns from` re-exports; the RN preset's
      // commonjs transform asserts unless this transform runs first.
      '@babel/plugin-transform-export-namespace-from',
      // The @formatjs Intl polyfills ship class static blocks, which
      // the Babel parser used by Jest cannot parse without this
      // transform — and transforming them keeps the bundle clear of a
      // syntax Hermes versions differ on (#889).
      '@babel/plugin-transform-class-static-block',
      ...(isTest ? [] : ['react-native-reanimated/plugin']),
    ],
  };
};
