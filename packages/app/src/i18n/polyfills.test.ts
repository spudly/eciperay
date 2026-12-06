/**
 * Regression test for #889: on Android, rendering the Meals hub threw
 * TypeError "undefined cannot be used as a constructor" because Hermes
 * provides no Intl.PluralRules and Lingui constructs one for every
 * plural message, while the @formatjs polyfills module was never
 * imported by any production code. This test recreates the Hermes
 * globals before the i18n module loads, so it only passes when loading
 * the i18n module installs the polyfills first.
 */
describe('Intl polyfills on a Hermes-like runtime (#889)', () => {
  it('formats plural messages when Intl.PluralRules and Intl.Locale are missing', () => {
    const pluralRulesDescriptor = Object.getOwnPropertyDescriptor(
      Intl,
      'PluralRules',
    );
    const localeDescriptor = Object.getOwnPropertyDescriptor(Intl, 'Locale');
    Reflect.deleteProperty(Intl, 'PluralRules');
    Reflect.deleteProperty(Intl, 'Locale');
    try {
      expect(Intl.PluralRules).toBeUndefined();
      jest.isolateModules(() => {
        const {createI18n, recipeCountLabel} =
          require('./i18n') as typeof import('./i18n');
        const i18n = createI18n('en-US');
        expect(recipeCountLabel(i18n, 1)).toBe('1 recipe');
        expect(recipeCountLabel(i18n, 5)).toBe('5 recipes');
        expect(typeof Intl.PluralRules).toBe('function');
      });
    } finally {
      if (pluralRulesDescriptor) {
        Object.defineProperty(Intl, 'PluralRules', pluralRulesDescriptor);
      }
      if (localeDescriptor) {
        Object.defineProperty(Intl, 'Locale', localeDescriptor);
      }
    }
  });
});
