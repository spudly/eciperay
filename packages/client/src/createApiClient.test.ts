import {createApiClient, type ApiError} from './createApiClient.js';
import {isDuplicateRecipeError} from './importApi.js';

type FetchCall = [string, {headers: Record<string, string>}];

const fetchCalls = (): FetchCall[] =>
  (global.fetch as jest.Mock).mock.calls as FetchCall[];

describe('createApiClient', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  test('sends Authorization header when token is present', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(({ok: true})),
      });
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve('token-abc'),
    });
    await client.fetch('/recipes');
    expect(fetchCalls()[0]?.[0]).toBe('http://localhost:8080/recipes');
    expect(fetchCalls()[0]?.[1].headers).toMatchObject({
      Authorization: 'Bearer token-abc',
    });
  });

  test('throws default message when error body is not JSON', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({
        ok: false,
        status: 500,
        text: () => Promise.resolve('Internal Server Error'),
      });
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    await expect(client.fetch('/broken')).rejects.toThrow(
      'API error 500: /broken',
    );
  });

  test('throws on non-ok response', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({
        ok: false,
        status: 404,
        text: () => Promise.resolve(JSON.stringify({error: 'Not found'})),
      });
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    await expect(client.fetch('/missing')).rejects.toThrow('Not found');
  });

  test('prefers the human message over the error code in error bodies', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({
        ok: false,
        status: 403,
        text: () =>
          Promise.resolve(
            JSON.stringify({
            error: 'plan_required',
            requiredPlan: 'power',
            plan: 'free',
            message:
              "This feature requires the Power plan. You're on the Free plan.",
            }),
          ),
      });
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    await expect(
      client.fetch('/account/personal-access-tokens'),
    ).rejects.toThrow(
      "This feature requires the Power plan. You're on the Free plan.",
    );
  });

  test('attaches the server error code to the thrown error (#296)', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({
        ok: false,
        status: 409,
        text: () =>
          Promise.resolve(
            JSON.stringify({
            error: 'duplicate_recipe',
            message: 'This recipe already exists in your library as "Pasta".',
            duplicate: {recipeId: 'recipe-uuid-9', title: 'Pasta'},
            }),
          ),
      });
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    const error = await client
      .fetch('/recipes/import/text')
      .catch((error_: unknown) => error_);
    expect(error).toBeInstanceOf(Error);
    expect((error as ApiError).code).toBe('duplicate_recipe');
    expect((error as Error).message).toContain('already exists');
    expect(isDuplicateRecipeError(error)).toBe(true);
    expect(isDuplicateRecipeError(new Error('other'))).toBe(false);
    expect(isDuplicateRecipeError(null)).toBe(false);
  });

  test('attaches the HTTP status to the thrown error (#344)', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({
        ok: false,
        status: 401,
        text: () => Promise.resolve(JSON.stringify({error: 'Invalid or expired token'})),
      });
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve('expired-token'),
    });
    const error = await client
      .fetch('/auth/sync', {method: 'POST'})
      .catch((error_: unknown) => error_);
    expect(error).toBeInstanceOf(Error);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).code).toBe('Invalid or expired token');
    expect((error as Error).message).toBe('Invalid or expired token');
  });

  test('returns undefined for 204 responses', async () => {
    global.fetch = jest.fn().mockResolvedValue({ok: true, status: 204});
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    await expect(
      client.fetch('/recipes/1', {method: 'DELETE'}),
    ).resolves.toBeUndefined();
  });

  test('omits Authorization when token is null and merges custom headers', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ok: true, status: 200, json: () => Promise.resolve({})});
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    await client.fetch('/recipes', {headers: {'X-Custom': '1'}});
    expect(fetchCalls()[0]?.[0]).toBe('http://localhost:8080/recipes');
    expect(fetchCalls()[0]?.[1].headers).toMatchObject({
      'Content-Type': 'application/json',
      'X-Custom': '1',
    });
    const headers = fetchCalls()[0]?.[1].headers ?? {};
    expect(headers['Authorization']).toBeUndefined();
  });

  test('merges Headers instance custom headers', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ok: true, status: 200, json: () => Promise.resolve({})});
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve('token-abc'),
    });
    const customHeaders = new Headers({'X-Custom': '2'});
    await client.fetch('/recipes', {headers: customHeaders});
    expect(fetchCalls()[0]?.[0]).toBe('http://localhost:8080/recipes');
    expect(fetchCalls()[0]?.[1].headers).toMatchObject({
      'Authorization': 'Bearer token-abc',
      'x-custom': '2',
    });
  });

  test('merges array custom headers', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ok: true, status: 200, json: () => Promise.resolve({})});
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    await client.fetch('/recipes', {headers: [['X-Custom', '3']]});
    expect(fetchCalls()[0]?.[0]).toBe('http://localhost:8080/recipes');
    expect(fetchCalls()[0]?.[1].headers).toMatchObject({'X-Custom': '3'});
  });
});

describe('createApiClient network failures', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  test('wraps a rejected fetch as a typed network_error ApiError (#378)', async () => {
    const cause = new TypeError('Failed to fetch');
    global.fetch = jest.fn().mockRejectedValue(cause);
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    const thrown: unknown = await client
      .fetch('/auth/sync')
      .catch((error: unknown) => error);
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toBe('Network error: /auth/sync');
    expect((thrown as {code?: string}).code).toBe('network_error');
    expect((thrown as {status?: number}).status).toBe(0);
    expect((thrown as {cause?: unknown}).cause).toBe(cause);
  });

  test('rethrows a rejected fetch unchanged when the caller aborted (#378)', async () => {
    const cause = new DOMException('The operation was aborted', 'AbortError');
    global.fetch = jest.fn().mockRejectedValue(cause);
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    const controller = new AbortController();
    controller.abort();
    await expect(
      client.fetch('/auth/sync', {signal: controller.signal}),
    ).rejects.toBe(cause);
  });

  test('wraps a body-read TypeError as a network_error ApiError (#378)', async () => {
    const cause = new TypeError('Failed to fetch');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.reject(cause),
    });
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    const thrown: unknown = await client
      .fetch('/auth/sync')
      .catch((error: unknown) => error);
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toBe('Network error: /auth/sync');
    expect((thrown as {code?: string}).code).toBe('network_error');
    expect((thrown as {status?: number}).status).toBe(0);
    expect((thrown as {cause?: unknown}).cause).toBe(cause);
  });

  test('rethrows a body-read SyntaxError unchanged (#378)', async () => {
    const cause = new SyntaxError('Unexpected end of JSON input');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.reject(cause),
    });
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    await expect(client.fetch('/auth/sync')).rejects.toBe(cause);
  });

  test('rethrows a body-read TypeError when the caller aborted (#378)', async () => {
    const cause = new TypeError('Failed to fetch');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.reject(cause),
    });
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    const controller = new AbortController();
    controller.abort();
    await expect(
      client.fetch('/auth/sync', {signal: controller.signal}),
    ).rejects.toBe(cause);
  });
});

describe('createApiClient message-only error bodies', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  test('ignores a message field unaccompanied by an error code', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({
        ok: false,
        status: 500,
        text: () => Promise.resolve(JSON.stringify({message: 'AI unavailable'})),
      });
    const client = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve(null),
    });
    await expect(client.fetch('/recipes/1/tweak-ai-sessions')).rejects.toThrow(
      'API error 500: /recipes/1/tweak-ai-sessions',
    );
  });
});
