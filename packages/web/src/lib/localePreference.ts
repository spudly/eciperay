/**
 * The visitor's explicit locale preference, carried in a cookie
 * (#984): the browser entry persists the locale it resolves so the
 * server can read the same choice from the Cookie header and render
 * in it — before this, the preference lived only in the browser's
 * language list and SSR always rendered English. The cookie is a
 * plain preference value (a BCP-47 tag), not a credential.
 */
export const LOCALE_COOKIE_NAME = 'eciperay-locale';

const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** The preferred locale named by a Cookie header, when it carries one. */
export const readLocaleFromCookieHeader = (
  cookieHeader: string | undefined,
): string | null => {
  if (cookieHeader === undefined) {
    return null;
  }
  for (const pair of cookieHeader.split(';')) {
    const separator = pair.indexOf('=');
    if (separator === -1) {
      continue;
    }
    if (pair.slice(0, separator).trim() === LOCALE_COOKIE_NAME) {
      const value = pair.slice(separator + 1).trim();
      return value === '' ? null : value;
    }
  }
  return null;
};

/**
 * An Accept-Language header as an ordered candidate list: tags in
 * header order (which is preference order), quality values and
 * parameters stripped — resolveLocale weighs the order, not the q
 * values, matching how the browser entry weighs navigator.languages.
 */
export const parseAcceptLanguage = (
  header: string | undefined,
): string[] => {
  if (header === undefined) {
    return [];
  }
  return header
    .split(',')
    .map(part => part.split(';')[0]?.trim() ?? '')
    .filter(tag => tag !== '');
};

/** The locale preference cookie in this browser, when one is set. */
export const readLocaleCookie = (): string | null =>
  readLocaleFromCookieHeader(document.cookie);

/** Persist the resolved locale so later SSR requests render in it. */
export const writeLocaleCookie = (locale: string): void => {
  const secure = globalThis.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
};
