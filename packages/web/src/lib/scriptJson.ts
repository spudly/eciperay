/**
 * Serialize a value for an inline <script> element (the SSR state
 * payload, JSON-LD blocks): JSON.stringify output with every `<`
 * replaced by its JSON unicode escape, so a string value containing
 * a script end tag can never terminate the element early in the
 * served document. The escape is JSON-native — parsers read it back
 * as the plain character — so consumers parse the text unchanged.
 */
export const serializeForInlineScript = (value: unknown): string =>
  JSON.stringify(value).replace(/</g, '\\u003c');
