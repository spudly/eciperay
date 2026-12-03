// Test stand-in for the bundled recipes SSR runtime entry (dist-ssr/
// renderRecipes.mjs, built by scripts/buildSsrBundle.mjs): same export
// shape, minimal render so attachSsrRoutes tests can prove the sibling
// bundle path is loaded when SSR_RENDERER_BUNDLE_PATH names the recipe
// bundle in the same directory.
import {createElement} from 'react';
import {renderToPipeableStream} from 'react-dom/server';

export const renderRecipesStreamDeterministic = (data, options) =>
  Promise.resolve(
    renderToPipeableStream(
      createElement(
        'h1',
        null,
        `Bundled recipes: ${data.discovery.map(recipe => recipe.title).join(', ')}`,
      ),
      options,
    ),
  );
