import {IncomingMessage} from 'node:http';
import {Socket} from 'node:net';

import {jest} from '@jest/globals';
import type {Request} from 'express';
import type {User} from '@supabase/supabase-js';

type GetUserResult = {
  data: {user: User | null};
  error: {
    message: string;
    status?: number;
    name?: string;
    code?: string;
  } | null;
};

const mockGetUser = jest.fn<() => Promise<GetUserResult>>();

jest.unstable_mockModule('../supabase.js', () => ({
  supabase: {auth: {getUser: mockGetUser}},
}));

const mockLoggerWarn = jest.fn();

jest.unstable_mockModule('./logger.js', () => ({
  logger: {warn: mockLoggerWarn},
}));

const mockServerLog = jest.fn();

jest.unstable_mockModule('./posthogLogs.js', () => ({
  serverLog: mockServerLog,
}));

const {
  authHeaderShape,
  extractBearerToken,
  extractSessionTokenFromCookieHeader,
  getAuthUserFromRequest,
  hasSessionCookie,
  lookupAuthUserFromCookie,
  lookupAuthUserFromRequest,
} = await import('./getAuthUser.js');

const user = {id: 'user-1', email: 'test@example.com'} as unknown as User;

const makeReq = (
  headers: Record<string, string>,
  extra: {method?: string; url?: string} = {},
): Request => {
  const req = new IncomingMessage(new Socket());
  req.headers = headers;
  if (extra.method) {
    req.method = extra.method;
  }
  if (extra.url) {
    req.url = extra.url;
  }
  return req as unknown as Request;
};

const authedReq = makeReq({authorization: 'Bearer token-123'});

describe('extractBearerToken', () => {
  test('returns the bearer token when the header is valid', () => {
    const req = makeReq({authorization: 'Bearer abc123'});
    expect(extractBearerToken(req)).toBe('abc123');
  });

  test('returns null when the authorization header is missing', () => {
    const req = makeReq({});
    expect(extractBearerToken(req)).toBeNull();
  });
});

describe('authHeaderShape (#951)', () => {
  test('classifies a missing authorization header as absent', () => {
    expect(authHeaderShape(makeReq({}))).toBe('absent');
    expect(authHeaderShape(makeReq({authorization: ''}))).toBe('absent');
  });

  test('classifies a non-Bearer scheme as non_bearer', () => {
    expect(authHeaderShape(makeReq({authorization: 'Basic dXNlcjpwYXNz'}))).toBe(
      'non_bearer',
    );
    expect(authHeaderShape(makeReq({authorization: 'Token abc123'}))).toBe(
      'non_bearer',
    );
  });

  test('classifies a Bearer scheme with no token as bearer_empty', () => {
    expect(authHeaderShape(makeReq({authorization: 'Bearer'}))).toBe(
      'bearer_empty',
    );
    expect(authHeaderShape(makeReq({authorization: 'Bearer '}))).toBe(
      'bearer_empty',
    );
  });

  test('classifies a Bearer scheme with a token as bearer_present', () => {
    expect(authHeaderShape(makeReq({authorization: 'Bearer abc123'}))).toBe(
      'bearer_present',
    );
  });
});

describe('hasSessionCookie (#951)', () => {
  test('is true when an sb-*-auth-token cookie name is present', () => {
    const req = makeReq({
      cookie: 'theme=dark; sb-testproject-auth-token=secret-value',
    });
    expect(hasSessionCookie(req)).toBe(true);
  });

  test('is false without a cookie header or without a session cookie', () => {
    expect(hasSessionCookie(makeReq({}))).toBe(false);
    expect(hasSessionCookie(makeReq({cookie: 'theme=dark'}))).toBe(false);
    // The -user companion cookie is not the session cookie.
    expect(
      hasSessionCookie(
        makeReq({cookie: 'sb-testproject-auth-token-user=secret-value'}),
      ),
    ).toBe(false);
  });
});

describe('getAuthUserFromRequest', () => {
  test('returns null when the request has no bearer token', async () => {
    const req = makeReq({});
    await expect(getAuthUserFromRequest(req)).resolves.toBeNull();
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  test('returns the user when Supabase accepts the token', async () => {
    mockGetUser.mockResolvedValue({data: {user}, error: null});
    await expect(getAuthUserFromRequest(authedReq)).resolves.toBe(user);
  });

  test('returns null when Supabase rejects the token', async () => {
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {message: 'Invalid token', status: 401},
    });
    await expect(getAuthUserFromRequest(authedReq)).resolves.toBeNull();
  });

  test('returns null when the Supabase lookup fails transiently', async () => {
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {message: 'Internal error', status: 500},
    });
    await expect(getAuthUserFromRequest(authedReq)).resolves.toBeNull();
  });
});

describe('lookupAuthUserFromRequest', () => {
  test('reports invalid when the request has no bearer token', async () => {
    const req = makeReq({});
    await expect(lookupAuthUserFromRequest(req)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  test('reports authenticated with the user when Supabase accepts the token', async () => {
    mockGetUser.mockResolvedValue({data: {user}, error: null});
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'authenticated',
      user,
    });
  });

  test('reports invalid when Supabase rejects the token with 401', async () => {
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {message: 'Invalid token', status: 401},
    });
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'invalid',
    });
  });

  test('reports invalid when Supabase reports the session is gone (session_not_found)', async () => {
    // auth-js converts a `session_not_found` response into an
    // AuthSessionMissingError with status 400 — the name, not the status,
    // marks it as a credential rejection.
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {
        message: 'Auth session missing!',
        name: 'AuthSessionMissingError',
        status: 400,
      },
    });
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'invalid',
    });
  });

  test('reports invalid when Supabase rejects the token with 403', async () => {
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {message: 'Forbidden', status: 403},
    });
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'invalid',
    });
  });

  test('logs the classified rejection reason for a 401 without the token (#805)', async () => {
    mockServerLog.mockClear();
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {message: 'Invalid token', status: 401},
    });
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockServerLog).toHaveBeenCalledWith('warn', 'Auth session rejected', {
      lookup_outcome: 'invalid',
      rejection_reason: 'supabase_401',
      supabase_error_status: 401,
    });
    // Privacy: no telemetry call may carry the bearer token.
    expect(JSON.stringify(mockServerLog.mock.calls)).not.toContain(
      'token-123',
    );
  });

  test('logs session_missing as its own rejection reason (#805)', async () => {
    mockServerLog.mockClear();
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {
        message: 'Auth session missing!',
        name: 'AuthSessionMissingError',
        status: 400,
        code: 'session_not_found',
      },
    });
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockServerLog).toHaveBeenCalledWith('warn', 'Auth session rejected', {
      lookup_outcome: 'invalid',
      rejection_reason: 'session_missing',
      supabase_error_name: 'AuthSessionMissingError',
      supabase_error_status: 400,
      supabase_error_code: 'session_not_found',
    });
    expect(JSON.stringify(mockServerLog.mock.calls)).not.toContain(
      'token-123',
    );
  });

  test('logs a 403 rejection with its own reason (#805)', async () => {
    mockServerLog.mockClear();
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {message: 'Forbidden', status: 403},
    });
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockServerLog).toHaveBeenCalledWith('warn', 'Auth session rejected', {
      lookup_outcome: 'invalid',
      rejection_reason: 'supabase_403',
      supabase_error_status: 403,
    });
  });

  test('logs a missing token as a rejection without calling Supabase (#805)', async () => {
    mockServerLog.mockClear();
    const req = makeReq({});
    await expect(lookupAuthUserFromRequest(req)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockGetUser).not.toHaveBeenCalled();
    expect(mockServerLog).toHaveBeenCalledWith('warn', 'Auth session rejected', {
      lookup_outcome: 'invalid',
      rejection_reason: 'missing_token',
      auth_header_shape: 'absent',
      session_cookie_present: false,
    });
  });

  test('logs privacy-safe request context on a missing token (#951)', async () => {
    mockServerLog.mockClear();
    const longUserAgent = `TestAgent/${'x'.repeat(300)}`;
    const req = makeReq(
      {
        authorization: 'Basic dXNlcjpwYXNz',
        'user-agent': longUserAgent,
        origin: 'https://www.eciperay.com',
        cookie:
          'theme=dark; sb-testproject-auth-token=cookie-secret-value',
      },
      {method: 'GET', url: '/api/recipes?share=query-secret'},
    );
    await expect(lookupAuthUserFromRequest(req)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockGetUser).not.toHaveBeenCalled();
    expect(mockServerLog).toHaveBeenCalledWith('warn', 'Auth session rejected', {
      lookup_outcome: 'invalid',
      rejection_reason: 'missing_token',
      route: '/api/recipes',
      method: 'GET',
      user_agent: longUserAgent.slice(0, 200),
      origin: 'https://www.eciperay.com',
      auth_header_shape: 'non_bearer',
      session_cookie_present: true,
    });
    // Privacy: no logged attribute may contain a credential or query value.
    const logged = JSON.stringify(mockServerLog.mock.calls);
    expect(logged).not.toContain('dXNlcjpwYXNz');
    expect(logged).not.toContain('cookie-secret-value');
    expect(logged).not.toContain('query-secret');
  });

  test('logs the matched route template on a missing token (#1285 tranche 6)', async () => {
    mockServerLog.mockClear();
    const req = makeReq({}, {method: 'GET', url: '/api/recipes/abc?x=1'});
    (req as unknown as {route: {path: string}}).route = {
      path: '/recipes/:id',
    };
    (req as unknown as {baseUrl: string}).baseUrl = '/api';
    await expect(lookupAuthUserFromRequest(req)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      'Auth session rejected',
      expect.objectContaining({route: '/api/recipes/:id'}) as Record<
        string,
        unknown
      >,
    );
  });

  test('logs bearer_empty shape for a Bearer header with no token (#951)', async () => {
    mockServerLog.mockClear();
    const req = makeReq({authorization: 'Bearer'});
    await expect(lookupAuthUserFromRequest(req)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      'Auth session rejected',
      expect.objectContaining({
        rejection_reason: 'missing_token',
        auth_header_shape: 'bearer_empty',
        session_cookie_present: false,
      }) as Record<string, unknown>,
    );
  });

  test('missing-token log for a cookie lookup names cookie presence without its value (#951)', async () => {
    mockServerLog.mockClear();
    const req = makeReq({
      cookie: 'sb-testproject-auth-token=malformed-cookie-secret',
    });
    await expect(lookupAuthUserFromCookie(req)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      'Auth session rejected',
      expect.objectContaining({
        rejection_reason: 'missing_token',
        session_cookie_present: true,
      }) as Record<string, unknown>,
    );
    expect(JSON.stringify(mockServerLog.mock.calls)).not.toContain(
      'malformed-cookie-secret',
    );
  });

  test('logs an unavailable lookup distinctly from a rejection (#805)', async () => {
    mockServerLog.mockClear();
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {message: 'Internal error', status: 500},
    });
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'unavailable',
    });
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      'Auth lookup unavailable',
      {
        lookup_outcome: 'unavailable',
        rejection_reason: 'supabase_error',
        supabase_error_status: 500,
      },
    );
    expect(JSON.stringify(mockServerLog.mock.calls)).not.toContain(
      'token-123',
    );
  });

  test('reports unavailable when Supabase fails with a 5xx', async () => {
    mockLoggerWarn.mockClear();
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {message: 'Internal error', status: 500},
    });
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'unavailable',
    });
    // The unavailable classification is logged with its cause (status and
    // Supabase message — never the bearer token) so an operator can tell
    // an auth outage from a network failure behind the caller's 503.
    expect(mockLoggerWarn).toHaveBeenCalledWith(
      {status: 500, supabaseError: 'Internal error'},
      expect.any(String),
    );
  });

  test('reports unavailable when the lookup error carries no status (network failure)', async () => {
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {message: 'fetch failed'},
    });
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'unavailable',
    });
  });

  test('reports unavailable when Supabase returns no user and no error', async () => {
    mockGetUser.mockResolvedValue({data: {user: null}, error: null});
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'unavailable',
    });
  });

  test('reports unavailable when the getUser call itself throws', async () => {
    mockLoggerWarn.mockClear();
    mockGetUser.mockRejectedValue(new Error('network unreachable'));
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'unavailable',
    });
    expect(mockLoggerWarn).toHaveBeenCalledWith(
      {err: expect.any(Error) as Error},
      expect.any(String),
    );
  });
});

const sessionCookie = (value: unknown) =>
  `sb-testproject-auth-token=${encodeURIComponent(JSON.stringify(value))}`;

describe('extractSessionTokenFromCookieHeader', () => {
  test('extracts the access_token from the session cookie among other cookies', () => {
    const header = `theme=dark; ${sessionCookie({access_token: 'tok-1'})}; other=1`;
    expect(extractSessionTokenFromCookieHeader(header)).toBe('tok-1');
  });

  test('ignores the -user companion cookie', () => {
    const header = `sb-testproject-auth-token-user=${encodeURIComponent(JSON.stringify({access_token: 'nope'}))}`;
    expect(extractSessionTokenFromCookieHeader(header)).toBeNull();
  });

  test('returns null when there is no cookie header or no session cookie', () => {
    expect(extractSessionTokenFromCookieHeader(undefined)).toBeNull();
    expect(extractSessionTokenFromCookieHeader('theme=dark')).toBeNull();
  });

  test('returns null for a cookie part without an equals sign and for bad percent-encoding', () => {
    expect(
      extractSessionTokenFromCookieHeader('lonely; theme=dark'),
    ).toBeNull();
    expect(
      extractSessionTokenFromCookieHeader(
        'sb-testproject-auth-token=%E0%A4%A',
      ),
    ).toBeNull();
  });

  test('returns null for malformed session JSON', () => {
    expect(
      extractSessionTokenFromCookieHeader(
        'sb-testproject-auth-token=not-json',
      ),
    ).toBeNull();
  });

  test('returns null when the session JSON has no string access_token', () => {
    expect(
      extractSessionTokenFromCookieHeader(sessionCookie({refresh_token: 'r'})),
    ).toBeNull();
  });
});

describe('lookupAuthUserFromCookie', () => {
  test('reports invalid when the request carries no session cookie', async () => {
    const req = makeReq({});
    await expect(lookupAuthUserFromCookie(req)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  test('reports invalid for malformed cookie JSON without calling Supabase', async () => {
    const req = makeReq({cookie: 'sb-testproject-auth-token=%7Bbroken'});
    await expect(lookupAuthUserFromCookie(req)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  test('reports authenticated when Supabase accepts the cookie token', async () => {
    mockGetUser.mockResolvedValue({data: {user}, error: null});
    const req = makeReq({cookie: sessionCookie({access_token: 'tok-1'})});
    await expect(lookupAuthUserFromCookie(req)).resolves.toEqual({
      status: 'authenticated',
      user,
    });
    expect(mockGetUser).toHaveBeenCalledWith('tok-1');
  });

  test('reports invalid when Supabase rejects the cookie token', async () => {
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {message: 'Invalid token', status: 401},
    });
    const req = makeReq({cookie: sessionCookie({access_token: 'tok-1'})});
    await expect(lookupAuthUserFromCookie(req)).resolves.toEqual({
      status: 'invalid',
    });
  });

  test('reports unavailable when the Supabase lookup fails transiently', async () => {
    mockGetUser.mockResolvedValue({
      data: {user: null},
      error: {message: 'Internal error', status: 500},
    });
    const req = makeReq({cookie: sessionCookie({access_token: 'tok-1'})});
    await expect(lookupAuthUserFromCookie(req)).resolves.toEqual({
      status: 'unavailable',
    });
  });
});

describe('getAuthUser uncovered branches (#1285 tranche 6)', () => {
  test('hasSessionCookie matches a bare cookie name with no = value', () => {
    const req = makeReq({cookie: 'theme=dark; sb-proj-auth-token'});
    expect(hasSessionCookie(req)).toBe(true);
  });

  test('reports unavailable when Supabase getUser throws', async () => {
    mockGetUser.mockRejectedValueOnce(new Error('network down'));
    await expect(lookupAuthUserFromRequest(authedReq)).resolves.toEqual({
      status: 'unavailable',
    });
    await expect(getAuthUserFromRequest(authedReq)).resolves.toBeNull();
  });

  test('missing-token route falls back to originalUrl over url', async () => {
    mockServerLog.mockClear();
    const req = makeReq({}, {method: 'GET', url: '/other?x=1'});
    (req as unknown as {originalUrl: string}).originalUrl = '/orig?y=2';
    await expect(lookupAuthUserFromRequest(req)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      'Auth session rejected',
      expect.objectContaining({route: '/orig'}) as Record<string, unknown>,
    );
  });

  test('missing-token route uses the route template when baseUrl is absent', async () => {
    mockServerLog.mockClear();
    const req = makeReq({}, {method: 'GET', url: '/api/recipes/abc?x=1'});
    (req as unknown as {route: {path: string}}).route = {
      path: '/recipes/:id',
    };
    await expect(lookupAuthUserFromRequest(req)).resolves.toEqual({
      status: 'invalid',
    });
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      'Auth session rejected',
      expect.objectContaining({route: '/recipes/:id'}) as Record<
        string,
        unknown
      >,
    );
  });
});

describe('getAuthUser route fallbacks (#1285 tranche 8)', () => {
  test('missing-token route falls back to req.url when originalUrl is absent', async () => {
    mockServerLog.mockClear();
    const req = makeReq({}, {method: 'GET', url: '/from-url?x=1'});
    await expect(lookupAuthUserFromRequest(req)).resolves.toEqual({status: 'invalid'});
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      'Auth session rejected',
      expect.objectContaining({route: '/from-url'}) as Record<string, unknown>,
    );
  });

  test('missing-token route is empty when url is explicitly undefined', async () => {
    mockServerLog.mockClear();
    const req = makeReq({}, {method: 'GET'});
    (req as unknown as {url: string | undefined}).url = undefined;
    await expect(lookupAuthUserFromRequest(req)).resolves.toEqual({status: 'invalid'});
    const attrs = mockServerLog.mock.calls.find(
      call => call[1] === 'Auth session rejected',
    )?.[2] as Record<string, unknown>;
    expect(attrs).not.toHaveProperty('route');
  });

  test('missing-token route is empty when neither originalUrl nor url is present', async () => {
    mockServerLog.mockClear();
    const req = makeReq({}, {method: 'GET'});
    await expect(lookupAuthUserFromRequest(req)).resolves.toEqual({status: 'invalid'});
    const attrs = mockServerLog.mock.calls.find(
      call => call[1] === 'Auth session rejected',
    )?.[2] as Record<string, unknown>;
    expect(attrs).not.toHaveProperty('route');
  });
});
