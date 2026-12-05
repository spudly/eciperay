// Test stand-in for the bundled SSR runtime entry (dist-ssr/
// renderPublicRecipe.mjs, built by scripts/buildSsrBundle.ts): same export
// shape, minimal render so attachSsrRoutes tests can prove the bundle path
// is loaded when SSR_RENDERER_BUNDLE_PATH names it.
import {createElement} from 'react';
import {renderToPipeableStream} from 'react-dom/server';

import type {PublicRecipeStreamRenderer} from '../../routes/ssr/servePublicRecipePage.js';

export const renderPublicRecipeStreamDeterministic: PublicRecipeStreamRenderer =
  (body, options) =>
    Promise.resolve(
      renderToPipeableStream(
        createElement('h1', null, `Bundled: ${body.recipe.title}`),
        options,
      ),
    );
