// Test stand-in for the bundled SSR entry (dist-ssr/renderApp.mjs,
// built by scripts/buildSsrBundle.ts): same export shape, minimal
// render so attachSsrRoutes tests can prove the bundle path is
// loaded when SSR_RENDERER_BUNDLE_PATH names it.
import {createElement} from 'react';
import {renderToPipeableStream} from 'react-dom/server';

import type {AppSsrRenderer} from '../../routes/ssr/attachSsrRoutes.js';

export const appSsrRenderer: AppSsrRenderer = {
  query: request =>
    Promise.resolve(
      request.url.includes('/recipes/')
        ? {redirectLocation: '/recipe/from-bundle', statusCode: 302}
        : {redirectLocation: null, statusCode: 200},
    ),
  render: (_request, options) =>
    Promise.resolve(
      renderToPipeableStream(
        createElement('h1', null, 'Bundled app page'),
        options,
      ),
    ),
};
