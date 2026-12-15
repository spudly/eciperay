import {Writable} from 'node:stream';

import type {PipeableStream} from 'react-dom/server';

import {appSsrRenderer} from './ssrEntry.js';

const collectStream = (stream: PipeableStream): Promise<string> =>
  new Promise(resolve => {
    let html = '';
    const sink = new Writable({
      write(chunk, _encoding, callback) {
        html += String(chunk);
        callback();
      },
      final(callback) {
        resolve(html);
        callback();
      },
    });
    stream.pipe(sink);
  });

const renderHtml = async (url: string): Promise<string> => {
  let html = '';
  const stream = await appSsrRenderer.render(url, {
    onShellReady() {
      // The stream is collected by the caller below.
    },
    onShellError(error) {
      throw error;
    },
    onError(error) {
      throw error;
    },
  });
  html = await collectStream(stream);
  return html;
};

describe('appSsrRenderer (#984)', () => {
  test('query reports 200 for a page in the route tree', async () => {
    await expect(
      appSsrRenderer.query('http://localhost/privacy'),
    ).resolves.toEqual({statusCode: 200});
  });

  test('query reports the redirect for the app recipe path', async () => {
    await expect(
      appSsrRenderer.query('http://localhost/recipes/abc-123/some-slug'),
    ).resolves.toEqual({
      redirectLocation: '/recipe/abc-123/some-slug',
      statusCode: 302,
    });
  });

  test('render streams the matched page', async () => {
    const html = await renderHtml('http://localhost/privacy');

    expect(html).toContain('Privacy Policy');
  });

  test('render rejects for a redirecting request', async () => {
    await expect(
      appSsrRenderer.render('http://localhost/recipes/abc-123/some-slug', {}),
    ).rejects.toThrow('redirecting request');
  });
});
