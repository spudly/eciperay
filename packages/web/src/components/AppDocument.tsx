import type {ReactNode} from 'react';

import type {SsrDocumentAssets} from '../lib/ssrContract.js';
import {serializeSsrState, SSR_STATE_ELEMENT_ID, type SsrState} from '../lib/ssrState.js';

type AppDocumentProps = {
  /** The built document's assets (bundle scripts, stylesheets). */
  assets: SsrDocumentAssets;
  /** The rendered app tree, placed inside the root element. */
  children: ReactNode;
  /** The locale the document is rendered in (the html lang). */
  lang: string;
  /** The state the client entry hydrates with (see lib/ssrState). */
  ssrState: SsrState;
};

/**
 * The full HTML document, rendered from the React tree (#984,
 * Stephen's directive): the SSR stream IS the document — doctype,
 * head, body — not a page fragment spliced into the built SPA
 * template. The head carries the document chrome (charset, viewport,
 * icons, the built bundle's stylesheets); per-page title/meta are
 * rendered by the pages' own head components and hoisted here by
 * React. The body carries the root element, the SSR state the
 * client hydrates with, and the built bundle's module scripts —
 * the same assets the built index.html names, extracted from it by
 * the server so the two never fork. The client entry renders this
 * too when it hydrates the document itself (#984), so the tree it
 * hydrates with is the tree the server rendered.
 */
export const AppDocument = ({
  assets,
  children,
  lang,
  ssrState,
}: AppDocumentProps) => (
  <html lang={lang}>
    <head>
      <meta charSet="UTF-8" />
      <meta
        name="viewport"
        content="width=device-width, initial-scale=1.0"
      />
      <link
        rel="icon"
        type="image/png"
        href="/favicon.png"
      />
      <link
        rel="apple-touch-icon"
        href="/apple-touch-icon.png"
      />
      {assets.styles.map(href => (
        <link
          key={href}
          rel="stylesheet"
          href={href}
        />
      ))}
    </head>
    <body>
      <div id="root">{children}</div>
      <script
        id={SSR_STATE_ELEMENT_ID}
        type="application/json"
        dangerouslySetInnerHTML={{__html: serializeSsrState(ssrState)}}
      />
      {assets.scripts.map(src => (
        <script
          key={src}
          type="module"
          src={src}
        />
      ))}
    </body>
  </html>
);

// Throwaway verification touch for #1331 (packages/web shape) — not for merge.
