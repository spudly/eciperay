import {renderToString} from 'react-dom/server';

import {AppDocument} from './AppDocument.js';

describe('AppDocument', () => {
  test('renders the full document: head chrome, assets, root, state, bundle scripts', () => {
    const html = renderToString(
      <AppDocument
        assets={{
          styles: ['/assets/index-abc.css'],
          scripts: ['/assets/index-abc.js'],
        }}
        ssrState={{session: null, dehydratedState: {mutations: [], queries: []}}}
      >
        <p>Page body</p>
      </AppDocument>,
    );

    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<meta charset="UTF-8"/>');
    expect(html).toContain('name="viewport"');
    expect(html).toContain('rel="icon"');
    expect(html).toContain('href="/assets/index-abc.css"');
    expect(html).toContain('<div id="root"><p>Page body</p></div>');
    expect(html).toContain('id="__ssr_state"');
    expect(html).toContain('"session":null');
    expect(html).toContain('src="/assets/index-abc.js"');
  });

  test('renders a document with no built assets', () => {
    const html = renderToString(
      <AppDocument
        assets={{styles: [], scripts: []}}
        ssrState={{session: null, dehydratedState: {mutations: [], queries: []}}}
      >
        <p>Page body</p>
      </AppDocument>,
    );

    expect(html).toContain('<div id="root"><p>Page body</p></div>');
    expect(html).not.toContain('rel="stylesheet"');
    expect(html).not.toContain('type="module"');
  });
});
