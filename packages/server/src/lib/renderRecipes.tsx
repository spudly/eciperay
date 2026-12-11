import {AppShellPage} from '@eciperay/client/AppShellPage';
import {RecipesPage} from '@spudly/ui';
import type {
  PipeableStream,
  RenderToPipeableStreamOptions,
} from 'react-dom/server';

import {buildAppShellProps} from './buildAppShellProps.js';
import {
  buildRecipesPageProps,
  buildSignedInRecipesPageProps,
} from './buildRecipesPageProps.js';
import type {RecipesPageData} from './loadRecipesPageData.js';
import {
  renderDeterministically,
  renderServerPageStream,
} from './renderServerPage.js';
import {getWebAppBaseUrl} from './seoUrls.js';

/**
 * Server renderer for the unified browse page at /recipes (#622, #793),
 * mirroring renderPublicRecipe.tsx: the DS RecipesPage renders inside
 * the Express process with react-dom/server, fed by the server's own
 * data access (loadRecipesPageData) — no internal HTTP hop. The shared
 * Tamagui/Voice setup lives in renderServerPage.tsx.
 *
 * Since #793 the page renders inside the AppShellPage wrap (the host
 * copy in @eciperay/client since the #995 rewire), so the
 * header (brand, nav, search, Sign in / profile actions) is part of
 * the SSR HTML for both variants — public for anonymous viewers, and
 * the signed-in variant (own + shared + discovery sections, full nav)
 * for a viewer whose session cookie authenticated. The fragment this
 * produces is streamed inside the built SPA document by the route
 * (serveRecipesPage), which is what loads the client bundle.
 *
 * The page declares its own canonical URL (React hoists the link into
 * the document head) so crawlers resolve /recipes as the canonical browse address.
 * Production loads this module through the bundled SSR runtime
 * (scripts/buildSsrBundle.ts → dist-ssr/renderRecipes.mjs, wired in
 * attachSsrRoutes).
 */
export const renderRecipesStream = (
  data: RecipesPageData,
  options: RenderToPipeableStreamOptions,
): PipeableStream =>
  renderServerPageStream(
    <>
      <link
        rel="canonical"
        href={new URL('/recipes', getWebAppBaseUrl()).toString()}
      />
      <AppShellPage
        {...buildAppShellProps(
          {
            signedIn: data.signedIn !== null,
            isAdmin: data.signedIn?.isAdmin ?? false,
            displayName: data.signedIn?.displayName ?? null,
            email: data.signedIn?.email ?? null,
          },
          'recipes',
        )}
      >
        {data.signedIn ? (
          <>
            <h1>Recipes</h1>
            <RecipesPage
              {...buildSignedInRecipesPageProps({
                own: data.signedIn.own,
                shared: data.signedIn.shared,
                discovery: data.discovery,
              })}
            />
          </>
        ) : (
          <RecipesPage {...buildRecipesPageProps(data.discovery)} />
        )}
      </AppShellPage>
    </>,
    options,
  );

/**
 * Deterministic variant for the serving path — see renderServerPage.tsx for the
 * Tamagui CSS registry warm-up rationale.
 */
export const renderRecipesStreamDeterministic = (
  data: RecipesPageData,
  options: RenderToPipeableStreamOptions,
): Promise<PipeableStream> =>
  renderDeterministically(
    renderOptions => renderRecipesStream(data, renderOptions),
    options,
  );
