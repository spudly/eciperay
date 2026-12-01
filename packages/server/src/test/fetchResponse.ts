/**
 * Builds a real fetch `Response` instance for tests that stub `fetch`.
 *
 * Tests used to cast object literals (`{ok, status, json} as Response`),
 * which `@typescript-eslint/no-unsafe-class-instance-assignment` rejects:
 * a literal is not a class instance. Constructing an actual `Response`
 * keeps the same observable surface the code under test reads — `ok` and
 * `status` come from the constructor (so `ok` is derived from `status`
 * exactly as a real response), `headers` go through the constructor, and
 * any `json` / `text` / `arrayBuffer` overrides are installed as own
 * properties on the instance.
 */
export type FetchResponseInit = {
  ok?: boolean;
  status?: number;
  headers?: ResponseInit['headers'];
  json?: Response['json'];
  text?: Response['text'];
  arrayBuffer?: Response['arrayBuffer'];
};

export const makeFetchResponse = (init: FetchResponseInit = {}): Response => {
  const status = init.status ?? (init.ok === false ? 500 : 200);
  const res = new Response(null, {status, headers: init.headers});
  const overrides: {
    json?: Response['json'];
    text?: Response['text'];
    arrayBuffer?: Response['arrayBuffer'];
  } = {};
  if (init.json) {
    overrides.json = init.json;
  }
  if (init.text) {
    overrides.text = init.text;
  }
  if (init.arrayBuffer) {
    overrides.arrayBuffer = init.arrayBuffer;
  }
  Object.assign(res, overrides);
  return res;
};
