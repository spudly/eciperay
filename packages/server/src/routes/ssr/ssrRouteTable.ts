import path from 'node:path';
import {pathToFileURL} from 'node:url';

import type {Express, Request, Response} from 'express';

import type {query as defaultQuery} from '../../db/query.js';

import {
  servePublicRecipePage,
  type PublicRecipeStreamRenderer,
} from './servePublicRecipePage.js';
import {
  serveRecipesPage,
  type RecipesStreamRenderer,
} from './serveRecipesPage.js';

type QueryFn = typeof defaultQuery;

export type SsrRenderers = {
  recipe?: PublicRecipeStreamRenderer;
  recipes?: RecipesStreamRenderer;
};

/**
 * One row of the SSR route table (#984 tranche T1): everything
 * attachSsrRoutes needs to serve one server-rendered route — its
 * path(s), how to load its renderer, and how to serve a request with
 * that renderer. Adding an SSR route is adding a row here (plus its
 * serve function and renderer), not another bespoke wiring block.
 *
 * Renderer loading is per-row because production cannot load the
 * design-system module graph untranspiled: the renderer comes from
 * the bundled SSR runtime (scripts/buildSsrBundle.ts, built into
 * dist-ssr/), located from SSR_RENDERER_BUNDLE_PATH, while everywhere
 * else (the tsx dev entry, the Jest pipeline — both apply the web
 * substitutions and transpile the DS graph) the source module is
 * imported directly. `bundleFile` maps the configured bundle path to
 * this route's bundle file: the public-recipe bundle is the file the
 * variable names; the recipes bundle is its sibling of the same name
 * pattern (renderRecipes next to renderPublicRecipe).
 */
type SsrRoute<Renderer> = {
  bundleExport: string;
  bundleFile: (bundlePath: string) => string;
  injectedRenderer: (injected: SsrRenderers) => Renderer | undefined;
  loadSourceRenderer: () => Promise<Renderer>;
  paths: string[];
  serve: (
    req: Request,
    res: Response,
    queryFn: QueryFn,
    render: Renderer,
  ) => Promise<boolean>;
};

const loadRouteRenderer = async <Renderer>(
  route: SsrRoute<Renderer>,
): Promise<Renderer> => {
  const bundlePath = process.env['SSR_RENDERER_BUNDLE_PATH'];
  if (bundlePath !== undefined) {
    const bundle = (await import(
      pathToFileURL(route.bundleFile(bundlePath)).href
    )) as Record<string, unknown>;
    return bundle[route.bundleExport] as Renderer;
  }
  return route.loadSourceRenderer();
};

type SsrRouteEntry = {
  paths: string[];
  register: (app: Express, queryFn: QueryFn, injected: SsrRenderers) => void;
};

const defineSsrRoute = <Renderer>(
  route: SsrRoute<Renderer>,
): SsrRouteEntry => ({
  paths: route.paths,
  register: (app, queryFn, injected) => {
    app.get(route.paths, (req, res, next) => {
      const run = async (): Promise<void> => {
        const render =
          route.injectedRenderer(injected) ??
          (await loadRouteRenderer(route));
        const handled = await route.serve(req, res, queryFn, render);
        if (!handled) {
          next();
        }
      };
      run().catch(next);
    });
  },
});

const publicRecipeRoute: SsrRoute<PublicRecipeStreamRenderer> = {
  // The slug is optional: /recipe/:id serves the page directly (the
  // canonical URL is declared in the rendered head — see
  // renderPublicRecipe), while a present-but-wrong slug
  // 301-redirects to the canonical slug inside servePublicRecipePage.
  paths: ['/recipe/:id/:slug', '/recipe/:id'],
  bundleFile: bundlePath => bundlePath,
  bundleExport: 'renderPublicRecipeStreamDeterministic',
  loadSourceRenderer: async () =>
    (await import('../../lib/renderPublicRecipe.js'))
      .renderPublicRecipeStreamDeterministic,
  injectedRenderer: injected => injected.recipe,
  serve: servePublicRecipePage,
};

const recipesRoute: SsrRoute<RecipesStreamRenderer> = {
  // /recipes is the ONE unified browse page (#622, Stephen's
  // 2026-11-21 decision: /recipes survives, /discover is removed):
  // served here with the public browse content for SEO, never
  // redirected. The client renders the same page at this URL and
  // applies signed-in personalization once auth resolves.
  paths: ['/recipes'],
  bundleFile: bundlePath =>
    path.join(
      path.dirname(bundlePath),
      `renderRecipes${path.extname(bundlePath)}`,
    ),
  bundleExport: 'renderRecipesStreamDeterministic',
  loadSourceRenderer: async () =>
    (await import('../../lib/renderRecipes.js'))
      .renderRecipesStreamDeterministic,
  injectedRenderer: injected => injected.recipes,
  serve: serveRecipesPage,
};

export const ssrRouteTable: SsrRouteEntry[] = [
  defineSsrRoute(publicRecipeRoute),
  defineSsrRoute(recipesRoute),
];
