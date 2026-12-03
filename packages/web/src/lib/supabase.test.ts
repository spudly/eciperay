describe('supabase', () => {
  test('creates client with cookie-mirroring storage and detectSessionInUrl', async () => {
    const createSupabaseClient = vi
      .fn()
      .mockReturnValue({auth: {getSession: vi.fn()}});
    vi.doMock('@eciperay/client', () => ({createSupabaseClient}));
    vi.doMock('./env.js', () => ({
      SUPABASE_URL: 'https://test.supabase.co',
      SUPABASE_ANON_KEY: 'test-key',
    }));
    vi.resetModules();
    await import('./supabase.js');
    expect(createSupabaseClient).toHaveBeenCalledTimes(1);
    const options = createSupabaseClient.mock.calls[0]?.[0] as {
      url: string;
      anonKey: string;
      storage: Storage;
      detectSessionInUrl: boolean;
    };
    expect(options.url).toBe('https://test.supabase.co');
    expect(options.anonKey).toBe('test-key');
    expect(options.detectSessionInUrl).toBe(true);
    // The storage is the cookie-mirroring adapter over localStorage
    // (#793): it reads/writes localStorage and mirrors the auth-token
    // key to a cookie.
    expect(options.storage).not.toBe(localStorage);
    options.storage.setItem('sb-test-auth-token', '{"access_token":"t"}');
    expect(localStorage.getItem('sb-test-auth-token')).toBe(
      '{"access_token":"t"}',
    );
    expect(document.cookie).toContain('sb-test-auth-token=');
    options.storage.removeItem('sb-test-auth-token');
    expect(localStorage.getItem('sb-test-auth-token')).toBeNull();
  });
});
