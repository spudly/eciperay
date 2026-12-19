import {Writable} from 'node:stream';

import type {Express, Request, Response} from 'express';
import type {
  PipeableStream,
  RenderToPipeableStreamOptions,
} from 'react-dom/server';

import {loadSsrBundle} from '../../lib/loadSsrBundle.js';
import {logger} from '../../lib/logger.js';
import {
  loadSsrDocumentAssets,
  type SsrDocumentAssets,
  type SsrDocumentAssetsLoader,
} from '../../lib/ssrDocumentAssets.js';

/**
 * The request the SSR renderer answers (the web package's
 * ssrEntry.tsx declares the same shape — the renderer is loaded as
 * a built bundle, so the contract is structural).
 */
type AppSsrRequest = {
  acceptLanguage?: string;
  apiOrigin: string;
  assets: SsrDocumentAssets;
  cookieHeader?: string;
  url: string;
};

type AppSsrQueryResult = {
  redirectLocation: string | null;
  statusCode: number;
};

export type AppSsrRenderer = {
  query: (request: AppSsrRequest) => Promise<AppSsrQueryResult>;
  render: (
    request: AppSsrRequest,
    options: RenderToPipeableStreamOptions,
  ) => Promise<PipeableStream>;
};

/**
 * Stream one SSR render to the response. The render IS the whole
 * document (the web renderer renders the document from the React
 * tree, #984), so the stream pipes straight to the response — no
 * template is spliced around it. HEAD responses run the same
 * render and discard the body: the status and headers must match
 * GET exactly, and only the payload differs. A shell error before
 * anything was sent becomes a plain non-cacheable 500.
 */
const pipeSsrStream = async (
  res: Response,
  startRender: (
    options: RenderToPipeableStreamOptions,
  ) => Promise<PipeableStream>,
  discardBody: boolean,
): Promise<void> => {
  // The renderer is async (its preparation completes before the
  // served stream exists), so onShellReady can fire before the
  // stream has been assigned here — pipe from whichever arrives
  // second.
  let shellReady = false;
  let stream: PipeableStream | undefined;
  const pipeWhenReady = (): void => {
    if (!shellReady || stream === undefined) {
      return;
    }
    if (discardBody) {
      const sink = new Writable({
        write(_chunk, _encoding, callback) {
          callback();
        },
        final(callback) {
          res.end();
          callback();
        },
      });
      stream.pipe(sink);
      return;
    }
    stream.pipe(res);
  };
  try {
    stream = await startRender({
      onShellReady() {
        shellReady = true;
        pipeWhenReady();
      },
      onShellError() {
        if (!res.headersSent) {
          res.set('Cache-Control', 'no-store');
          res.status(500).type('text/html');
          res.send('<h1>Something went wrong</h1>');
        }
      },
      onError() {
        // Before the shell, an error still owns the response: it
        // becomes a plain 500. Once the shell is ready the status
        // is committed — a late boundary error is handled in-stream
        // by React (the boundary switches to client rendering), so
        // the status the handler decided stands. (React may not
        // have flushed a byte yet at that point, so headersSent
        // alone cannot tell the two apart.)
        if (!shellReady && !res.headersSent) {
          res.set('Cache-Control', 'no-store');
          res.status(500);
        }
      },
    });
  } catch (error) {
    if (!res.headersSent) {
      res.set('Cache-Control', 'no-store');
      res.status(500);
    }
    throw error;
  }
  pipeWhenReady();
};

// The public URL the document is rendered for (#984): canonical
// links and the document origin must name the address the visitor
// actually used. A configured public origin (WEB_APP_BASE_URL, the
// same variable the SEO URLs are built from) wins; behind the
// TLS-terminating ingress the forwarded protocol is the public
// scheme. Hardcoding http here produced wrong canonical URLs and
// hydration mismatches on every HTTPS deployment.
const requestUrl = (req: Request): string => {
  const configuredOrigin = process.env['WEB_APP_BASE_URL'];
  if (configuredOrigin) {
    return `${configuredOrigin.replace(/\/+$/, '')}${req.originalUrl}`;
  }
  const forwardedHeader = req.headers['x-forwarded-proto'];
  const forwardedProto = (
    Array.isArray(forwardedHeader) ? forwardedHeader[0] : forwardedHeader
  )
    ?.split(',')[0]
    ?.trim();
  const protocol =
    forwardedProto === 'https' || forwardedProto === 'http'
      ? forwardedProto
      : req.protocol;
  return `${protocol}://${req.get('host') ?? 'localhost'}${req.originalUrl}`;
};

// The origin the renderer's server-side API calls go to (#984):
// this server's own loopback listener by default — the API is this
// process — so a request can never steer credentialed fetches to
// an unintended destination by choosing a Host header. Only
// configuration moves it: SSR_API_ORIGIN, for split deployments
// where the API is a different service than the SSR host.
const ssrApiOrigin = (): string =>
  process.env['SSR_API_ORIGIN'] ??
  `http://127.0.0.1:${process.env['PORT'] ?? '8080'}`;

// One cache policy for every SSR HTML response (#984): the HTML
// varies by the viewer's credentials and by the negotiated locale,
// so shared caches must key on all three inputs, and a request
// carrying credentials is never shared-cached at all. Redirects
// get the same policy — a redirect can be authentication-dependent.
const applySsrCachePolicy = (req: Request, res: Response): void => {
  res.vary('Accept-Language');
  res.vary('Authorization');
  res.vary('Cookie');
  if (
    req.headers.authorization !== undefined ||
    req.headers.cookie !== undefined
  ) {
    res.set('Cache-Control', 'private, no-store');
  } else {
    res.set('Cache-Control', 'public, max-age=60');
  }
};

/**
 * Answer a request the SSR layer cannot serve (#984 R5): the SPA
 * document fallback is retired, so a bundle or document failure is
 * a loud, non-cacheable 500 — a deploy blocker — never a silently
 * served client shell.
 */
const failSsrUnavailable = (res: Response): void => {
  if (res.headersSent) {
    return;
  }
  res.set('Cache-Control', 'no-store');
  res.status(500).type('text/html');
  res.send('<h1>Something went wrong</h1>');
};

/**
 * Attach the ONE SSR handler (#984): every GET or HEAD that reaches
 * here is rendered on the server through the web router's static
 * handler (packages/web/src/ssrEntry.tsx) — there is no per-route
 * table and no page is excluded. Gated on SSR_ENABLED=1 (the
 * deployment flag, renamed from SSR_PUBLIC_RECIPE in R5 now that
 * SSR covers every route; default off) so the handler stays dark
 * until the deployment enables it. Static assets are served before
 * this handler (server.ts), so asset requests never reach the
 * renderer; there is no document fallback after it (R5).
 *
 * The renderer loads lazily from the built bundle named by
 * SSR_RENDERER_BUNDLE_PATH (scripts/buildSsrBundle.ts): a static
 * import would load the web/DS graph on every server start, and the
 * source entry is NOT loadable under the server runtime (it needs
 * the bundle's transforms — .po catalogs, import.meta.env, web-first
 * module resolution), so there is deliberately no source fallback.
 * A bundle that fails to load, or a missing built document, is a
 * loud 500 (R5, Stephen's Q3 Option A). Tests inject a renderer
 * directly.
 */
export const attachSsrRoutes = (
  app: Express,
  loadAssets: SsrDocumentAssetsLoader = loadSsrDocumentAssets,
  injectedRenderer?: AppSsrRenderer,
): void => {
  if (injectedRenderer === undefined && process.env['SSR_ENABLED'] !== '1') {
    return;
  }

  let rendererPromise: Promise<AppSsrRenderer> | undefined;
  const loadRenderer = (): Promise<AppSsrRenderer> => {
    rendererPromise ??= (async () => {
      const bundlePath = process.env['SSR_RENDERER_BUNDLE_PATH'];
      if (bundlePath === undefined) {
        throw new Error(
          'SSR_RENDERER_BUNDLE_PATH is not set: the SSR renderer ships only as a built bundle (packages/server/scripts/buildSsrBundle.ts)',
        );
      }
      // Loaded through loadSsrBundle, NOT a dynamic import: this
      // process runs under tsx, whose loader re-transforms the
      // pre-bundled file and inflates the first-render footprint
      // by ~500 MB RSS (#1266).
      const bundle = await loadSsrBundle(bundlePath);
      return bundle.appSsrRenderer as AppSsrRenderer;
    })();
    return rendererPromise;
  };

  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    const run = async (): Promise<void> => {
      let renderer = injectedRenderer;
      if (renderer === undefined) {
        try {
          renderer = await loadRenderer();
        } catch (error) {
          logger.error(
            {err: error},
            'SSR renderer bundle failed to load; answering a loud 500 (no SPA fallback, #984 R5)',
          );
          failSsrUnavailable(res);
          return;
        }
      }
      const assets = await loadAssets();
      if (!assets) {
        logger.error(
          'SSR document assets unavailable; answering a loud 500 (no SPA fallback, #984 R5)',
        );
        failSsrUnavailable(res);
        return;
      }
      const request: AppSsrRequest = {
        acceptLanguage: req.headers['accept-language'],
        apiOrigin: ssrApiOrigin(),
        assets,
        cookieHeader: req.headers.cookie,
        url: requestUrl(req),
      };
      const {redirectLocation, statusCode} = await renderer.query(request);
      applySsrCachePolicy(req, res);
      if (redirectLocation !== null) {
        res.redirect(statusCode, redirectLocation);
        return;
      }
      res.status(statusCode).type('text/html');
      await pipeSsrStream(
        res,
        options => renderer.render(request, options),
        req.method === 'HEAD',
      );
    };
    run().catch(next);
  });
};
