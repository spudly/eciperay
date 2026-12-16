import {
  LOCALE_COOKIE_NAME,
  parseAcceptLanguage,
  readLocaleCookie,
  readLocaleFromCookieHeader,
  writeLocaleCookie,
} from './localePreference.js';

describe('readLocaleFromCookieHeader', () => {
  test('returns null without a header', () => {
    expect(readLocaleFromCookieHeader(undefined)).toBeNull();
  });

  test('returns null when the header has no locale cookie', () => {
    expect(readLocaleFromCookieHeader('session=abc; theme=dark')).toBeNull();
  });

  test('returns the locale cookie value', () => {
    expect(
      readLocaleFromCookieHeader(`session=abc; ${LOCALE_COOKIE_NAME}=en-XA`),
    ).toBe('en-XA');
  });

  test('returns null for an empty locale cookie value', () => {
    expect(readLocaleFromCookieHeader(`${LOCALE_COOKIE_NAME}=`)).toBeNull();
  });

  test('skips cookie pairs without a value separator', () => {
    expect(
      readLocaleFromCookieHeader(`flag; ${LOCALE_COOKIE_NAME}=en-US`),
    ).toBe('en-US');
  });
});

describe('parseAcceptLanguage', () => {
  test('returns an empty list without a header', () => {
    expect(parseAcceptLanguage(undefined)).toEqual([]);
  });

  test('returns the tags in order with quality values stripped', () => {
    expect(parseAcceptLanguage('en-XA,en;q=0.9,fr;q=0.8')).toEqual([
      'en-XA',
      'en',
      'fr',
    ]);
  });

  test('drops empty entries', () => {
    expect(parseAcceptLanguage('en-US, ,fr')).toEqual(['en-US', 'fr']);
  });
});

describe('the browser locale cookie', () => {
  test('writeLocaleCookie persists the locale and readLocaleCookie reads it back', () => {
    writeLocaleCookie('en-XA');

    expect(document.cookie).toContain(`${LOCALE_COOKIE_NAME}=en-XA`);
    expect(readLocaleCookie()).toBe('en-XA');
  });
});
