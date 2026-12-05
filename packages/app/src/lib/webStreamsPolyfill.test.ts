/**
 * Regression test for #822: Android sign-in and session restore threw
 * "Property 'ReadableStream' doesn't exist" because Hermes provides no
 * web-streams globals while @supabase/supabase-js references them. The app
 * entry (packages/app/index.js) imports the same polyfill entry used here
 * before the Supabase client is created; this test pins that the polyfill
 * installs the globals the auth path depends on.
 */
import 'web-streams-polyfill/polyfill';

describe('web-streams polyfill (#822)', () => {
  it('provides ReadableStream as a function', () => {
    expect(typeof globalThis.ReadableStream).toBe('function');
  });

  it('provides WritableStream as a function', () => {
    expect(typeof globalThis.WritableStream).toBe('function');
  });

  it('provides TransformStream as a function', () => {
    expect(typeof globalThis.TransformStream).toBe('function');
  });

  it('creates a readable stream that can be read to completion', async () => {
    const stream = new globalThis.ReadableStream<string>({
      start(controller) {
        controller.enqueue('signed-in');
        controller.close();
      },
    });
    const reader = stream.getReader();
    const first = await reader.read();
    expect(first).toEqual({done: false, value: 'signed-in'});
    const second = await reader.read();
    expect(second.done).toBe(true);
  });
});
