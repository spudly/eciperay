import type {Express} from 'express';

import {query as defaultQuery} from '../../db/query.js';

import type {PublicRecipeStreamRenderer} from './servePublicRecipePage.js';
import {ssrRouteTable, type SsrRenderers} from './ssrRouteTable.js';

export type {SsrRenderers} from './ssrRouteTable.js';

type QueryFn = typeof defaultQuery;

/**
 * Attach the SSR routes from the per-route table (ssrRouteTable.ts —
 * #304 public recipe, #622 /recipes; #984 tranche T1 generalised the
 * wiring into the table). Gated on SSR_PUBLIC_RECIPE=1 (default off)
 * so the routes stay dark until the deployment enables them. The
 * renderers load lazily inside the handlers: a static import would
 * load the DS graph on every server start, including API-only runs.
 * Tests inject renderers directly — either a single recipe renderer
 * (the original shape) or a {recipe, recipes} pair.
 */
export const attachSsrRoutes = (
  app: Express,
  queryFn: QueryFn = defaultQuery,
  injectedRender?: PublicRecipeStreamRenderer | SsrRenderers,
): void => {
  const injected: SsrRenderers =
    typeof injectedRender === 'function'
      ? {recipe: injectedRender}
      : (injectedRender ?? {});
  if (
    injected.recipe === undefined &&
    injected.recipes === undefined &&
    process.env['SSR_PUBLIC_RECIPE'] !== '1'
  ) {
    return;
  }

  for (const route of ssrRouteTable) {
    route.register(app, queryFn, injected);
  }
};
